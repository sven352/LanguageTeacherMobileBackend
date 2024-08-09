import User from '../models/User.js';
import { hashPassword, verifyPassword, generateToken, generateVerificationToken } from '../utils/hashUtil.js';
import sendEmail from '../utils/emailUtil.js';
import config from '../../config/config.js';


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
        sendEmail(email, "Verify Email", `Please verify your email by clicking here: ${config.FRONTEND_URL}verify-email/${emailVerificationToken}`)
        // return { _id: newUser._id, username: newUser.username, email: newUser.email, role: newUser.role };
        return newUser;
    } catch (error) {
        // check if mongodb error is due to duplicate username or email
        if (error.code === 11000) {
            if (error.keyPattern.username) {
                throw new Error('Username already exists');
            } else if (error.keyPattern.email) {
                throw new Error('Email already exists');
            }
        }
        console.log(error);
        throw new Error('Error creating user');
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

export { registerUser, loginUser, verifyUserEmail };

