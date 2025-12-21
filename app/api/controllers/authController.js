import User from '../../models/User.js';
import { body, validationResult } from 'express-validator';
import { registerUser, loginUser, 
    sendUserVerificationEmail, verifyUserEmail, 
    forgotUserPassword, resetUserPassword, 
    preLoginUser, verifyPreLoginUser 
} from '../../services/authService.js';
import settingsService from "../../services/settingsService.js";

// Helper function to sanitize input
const sanitizeInput = (input) => {
    if (typeof input !== 'string') return input;
    // Remove any potential XSS attempts
    return input
        .replace(/[<>"']/g, '')
        .trim();
};
const register = async (req, res) => {
    try {
        // Sanitize inputs
        const username = sanitizeInput(req.body.username);
        const email = sanitizeInput(req.body.email);
        const password = req.body.password; // Don't sanitize password
        const registrationPassword = req.body.registrationPassword;
        
        // Validate registration password
        const expectedRegistrationPassword = process.env.REGISTRATION_PASSWORD;
        if (!registrationPassword || registrationPassword !== expectedRegistrationPassword) {
            return res.status(403).json({ message: 'Invalid registration code' });
        }
        
        const user = await registerUser({ username, email, password });
        res.status(201).json({ _id: user._id, username: user.username, email: user.email, role: user.role });
    } catch (error) {
        console.log("auth controller", error.message, error.code);
        if (error.code === 409) {
            // Generic error to prevent username/email enumeration
            res.status(400).json({ message: 'Registration failed. Please check your details.' });
        }
        else if (error.message === "Error sending email") {
            res.status(400).json({ message: 'Registration failed. Please try again.' });
        } else {
            res.status(400).json({ message: 'Registration failed. Please try again.' });
        }
    }
};

const verifyEmail = async (req, res) => {
    try {
        const { token } = req.params
        const user = await verifyUserEmail(token);
        console.log("user:", user);
        if (!user) {
            res.status(404).send("User not found or email already verified");
        } else {
            user.emailVerified = true;
            user.emailVerificationToken = undefined;
            await user.save();            
            res.json({
                _id: user._id,
                username: user.username,
                email: user.email,
                emailVerified: user.emailVerified,
                roles: user.role
            })
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const sendVerificationEmail = async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email: email });
        if (!user) {
            res.status(404).send("User not found");
        } else if (user.emailVerified) {
            res.status(400).send("Email already verified");
        } else {
            const token = user.emailVerificationToken;
            await sendUserVerificationEmail(email, token);
            res.status(200).send("Verification email sent");
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const login = async (req, res) => {
    try {
        // Sanitize inputs
        const username = sanitizeInput(req.body.username);
        const password = req.body.password; // Don't sanitize password
        
        const { user, token } = await loginUser({ username, password });
        console.log(user);
        if (user.emailVerified === false) {
            res.status(401).json({ message: 'Please verify your email before logging in' });
            return;
        }
        const { preferences } = await settingsService.loadPreferences(user._id);
        console.log(preferences);
        res.json({
            _id: user._id,
            username: user.username,
            preferences: preferences? preferences : {},
            email: user.email,
            emailVerified: user.emailVerified,
            roles: user.role,
            token: token,
            token_type: "bearer",

        });
        console.log(user.username + " logged in." + " Email verified: " + user.emailVerified);
    } catch (error) {
        // Generic error message to prevent username enumeration
        res.status(401).json({ message: 'Invalid credentials' });
    }
};

const forgotPassword = async (req, res) => {
    const email = sanitizeInput(req.body.email);

    try {
        const { user, token } = await forgotUserPassword(email);
        // Always return success to prevent email enumeration
        res.status(200).json({ message: 'If your email is registered, you will receive a password reset link' });
    } catch (error) {
        console.log(error.message)
        // Always return same message to prevent email enumeration
        res.status(200).json({ message: 'If your email is registered, you will receive a password reset link' });
    }
}

const resetPassword =   async (req, res) => {
    const { token } = req.params;
    const { password } = req.body;
    try {
        const user = await resetUserPassword(token, password);
        res.status(200).json({
            username: user.username,
            email: user.email})
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const preLogin = async (req, res) => {
    try {
        const { password } = req.body;
        const preLoginToken  = await preLoginUser(password);
        res.status(200).json({ preLoginToken });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

const verifyPreLogin = async (req, res) => {
    try {
        const { preLoginToken } = req.body;
        const session = await verifyPreLoginUser(preLoginToken);
        res.status(200).json({ session });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
}

export default { register, login, verifyEmail, sendVerificationEmail, forgotPassword, resetPassword, preLogin, verifyPreLogin };
