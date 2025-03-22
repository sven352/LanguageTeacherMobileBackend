import User from '../models/User.js';
import { hashPassword, verifyPassword, generateToken, generateVerificationToken } from '../utils/hashUtil.js';
import sendEmail from '../utils/emailUtil.js';
import config from '../../config/config.js';
import { createPresession, retrievePresession } from '../utils/sessionManager.js';


const registerUser = async ({ username, email, password}) => {
    try {
        const provider = "email";
        const hashedPassword = await hashPassword(password);
        const emailVerificationToken = await generateVerificationToken();
        const newUser = await User.create({
            username,
            email,
            emailVerified: false,
            provider,
            hashedPassword: hashedPassword,
            role: 'user', // default role, adjust as necessary
            emailVerificationToken: emailVerificationToken
        });
        const isSent = await sendEmail(email, "Verify Email", `Please verify your email by clicking here: ${config.FRONTEND_URL}verifyEmail/${emailVerificationToken}`)
        if (!isSent) {
            const error = new Error('Error sending email');
            error.code = 500;
            throw error;
        }
        // return { _id: newUser._id, username: newUser.username, email: newUser.email, role: newUser.role };
        return newUser;
    } catch (error) {
        // check if mongodb error is due to duplicate username or email
        if (error.code === 11000) {
            if (error.keyPattern.username) {
                const error = new Error('Username already exists');
                error.code = 409;
                throw error;

            } else if (error.keyPattern.email) {
                const error = new Error('Email already exists');
                error.code = 409;
                throw error;
            }
        }
        error = new Error('Error creating user');
        error.code = 500;
        throw error;
    }
};

const loginUser = async ({ username, password }) => {
    try {
        // check if user exists
        const user = await User.findOne({ username: username });
        if (!user) {
            const error =  new Error('User not found');
            error.status = 401;
            throw error;
        }
        if (user.provider === "email" && !user.emailVerified) {
            const error = new Error('Email not verified');
            error.status = 401;
            throw error;
        }
        // check if password is valid
        const isPasswordValid = await verifyPassword(password, user.hashedPassword);
        if (!isPasswordValid) {
            const error = new Error('Invalid password');
            error.status = 401;
            throw error;
        }
        // generate token
        const token = generateToken(user);
        return { user: { _id: user._id, username: user.username, email: user.email, emailVerified: user.emailVerified, role: user.role }, token };
    } catch (error) {
        if (error.status === 401) {
            throw error;
        } else {
            throw new Error('Error logging');
        }
    }
};

const verifyUserEmail = async (token) => {
    const user = await User.findOne({ emailVerificationToken: token, emailVerified: false });
    return user
};

const sendUserVerificationEmail = async (email, token) => {
    const isSent = await sendEmail(email, "Verify Email", `Please verify your email by clicking here: ${config.FRONTEND_URL}verifyEmail/${token}`)
    if (!isSent) {
        const error = new Error('Error sending email');
        error.code = 500;
        throw error;
    }
    return isSent;
}

const forgotUserPassword = async (email) => {
    try {
        const user = await User.findOne({ email: email });
        if (!user) {
            console.log("no user founr for email:", email);
            throw new Error('User not found');
        }
        if (user.provider !== 'email') {
            throw new Error("This email is linked to a " + user.provider + " account. Please login with " + user.provider);
        }
        const token = await generateVerificationToken();
        user.passwordResetToken = token;
        await user.save();
        const isSent = await sendEmail(email, "Reset Password", `Please reset your password by clicking here: ${config.FRONTEND_URL}reset-password/${token}`);
        if (!isSent) {
            throw new Error('Error sending email');
        }
        return { user, token };
    } catch (error) {
        console.log("forgot password error:", error);
        throw new Error(error.message || 'Error occurred while processing the request');
    }
}

const resetUserPassword = async (token, password) => {
    const user = await User.findOne({ passwordResetToken: token });
    if (!user) {
        throw new Error('Invalid token');
    }
    if (user.passwordResetToken !== token) {
        throw new Error('Invalid token');
    }
    user.hashedPassword = await hashPassword(password);
    user.passwordResetToken = undefined;
    user.emailVerificationToken = undefined;
    user.emailVerified = true;
    await user.save();
    return user;
}

const preLoginUser = async (password) => {
    const isValid = password === process.env.PRELOGIN_PASSWORD;
    if (!isValid) {
        throw new Error('Invalid password');
    }
    const preLoginToken = await generateVerificationToken();
    const sessionId = await createPresession(preLoginToken);

    return preLoginToken;
}

const verifyPreLoginUser = async (token) => { 
    const session = await retrievePresession(token);
    if (!session) {
        throw new Error('Invalid token');
    }
    return session;
}

export { registerUser, 
    loginUser,
    verifyUserEmail,
    sendUserVerificationEmail,
    forgotUserPassword,
    resetUserPassword,
    preLoginUser,
    verifyPreLoginUser };

