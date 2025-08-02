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
router.get("/auth/google", passport.authenticate("google", { 
    scope: ["profile", "email"]
}));
router.get("/auth/google/redirect", passport.authenticate("google", { 
    failureRedirect: `${config.FRONTEND_URL}login`,
    session: false
}), 
    async (req, res) => {
        const token = generateToken(req.user);
        const user = {
            _id: req.user._id,
            username: req.user.username,
            email: req.user.email,
            emailVerified: true,
            roles: req.user.role,
            provider: req.user.provider,
            token: token
        }
        const sessionId = await createSession(user);
        console.log("redirecting to fetch-token page");
        res.redirect(`${config.FRONTEND_URL}fetch-token?session_id=${sessionId}`);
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
