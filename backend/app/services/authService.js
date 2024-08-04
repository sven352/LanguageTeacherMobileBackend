import User from '../models/User.js';
import { hashPassword, verifyPassword, generateToken } from '../utils/hashUtil.js';


const registerUser = async ({ username, email, password}) => {
    try {
        const provider = "email";
        const hashedPassword = await hashPassword(password);
        const newUser = await User.create({
            username,
            email,
            provider,
            hashedPassword: hashedPassword,
            role: 'user' // default role, adjust as necessary
        });
        return { _id: newUser._id, username: newUser.username, email: newUser.email, role: newUser.role };
    } catch (error) {
        // check if mongodb error is due to duplicate username or email
        if (error.code === 11000) {
            if (error.keyPattern.username) {
                throw new Error('Username already exists');
            } else if (error.keyPattern.email) {
                throw new Error('Email already exists');
            }
        }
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
        return { user: { _id: user._id, username: user.username, email: user.email, role: user.role }, token };
    } catch (error) {
        if (error.status === 401) {
            throw error;
        } else {
            throw new Error('Error logging');
        }
    }
};

export { registerUser, loginUser };

