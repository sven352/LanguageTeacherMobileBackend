import express from 'express';
import  authController from '../controllers/authController.js';
import passport from 'passport';
import {generateToken} from '../../utils/hashUtil.js';
import {createSession, retrieveSession} from '../../utils/sessionManager.js';
import config from '../../../config/config.js';

const router = express.Router();


// Define specific routes for login and register
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post("/verify-email/:token", authController.verifyEmail);
router.post("/send-verification-email", authController.sendVerificationEmail);
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password/:token", authController.resetPassword);
router.post("/prelogin", authController.preLogin);
router.post("/verify-prelogintoken", authController.verifyPreLogin);

// Google OAuth
router.get("/auth/google", (req, res, next) => {
    const { regCode } = req.query;
    // Pass regCode through state parameter
    const authOptions = {
        scope: ["profile", "email"],
        state: regCode ? JSON.stringify({ regCode }) : JSON.stringify({ isLogin: true })
    };
    passport.authenticate("google", authOptions)(req, res, next);
});
router.get("/auth/google/redirect", (req, res, next) => {
    passport.authenticate("google", { session: false }, async (err, user, info) => {
        if (err) {
            console.error("OAuth error:", err);
            return res.redirect(`${config.FRONTEND_URL}login?error=auth_failed`);
        }
        
        if (!user) {
            // Check the info message to determine the error type
            const errorType = info?.message || 'auth_failed';
            console.log("OAuth failed with info:", errorType);
            return res.redirect(`${config.FRONTEND_URL}login?error=${errorType}`);
        }
        
        // Success - generate token and redirect
        const token = generateToken(user);
        const userData = {
            _id: user._id,
            username: user.username,
            email: user.email,
            emailVerified: true,
            roles: user.role,
            provider: user.provider,
            token: token
        }
        const sessionId = await createSession(userData);
        console.log("redirecting to fetch-token page");
        res.redirect(`${config.FRONTEND_URL}fetch-token?session_id=${sessionId}`);
    })(req, res, next);
});

router.get("/get-token/:session_id", async (req, res) => {
    const { session_id } = req.params;
    const session = await retrieveSession(session_id);
    if (session) {
        res.json({ user: session.user });
    } else {
        res.status(404).send("Session not found or expired");
    }
});
export default router;
