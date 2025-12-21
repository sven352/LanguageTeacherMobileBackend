import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import  authController from '../controllers/authController.js';
import passport from 'passport';
import {generateToken} from '../../utils/hashUtil.js';
import {createSession, retrieveSession} from '../../utils/sessionManager.js';
import RegistrationToken from '../../models/RegistrationToken.js';
import config from '../../../config/config.js';

const router = express.Router();

// Security: Rate limiting for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Too many authentication attempts. Please try again in 15 minutes.'
    });
  },
});

const strictAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: { message: 'Too many failed attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      message: 'Too many failed attempts. Please try again in 15 minutes.'
    });
  },
});


// Define specific routes for login and register
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);

// Security: Preflight check for OAuth to verify rate limit before redirect
router.get('/auth/check-rate-limit', authLimiter, (req, res) => {
    // If we reach here, rate limit has not been exceeded
    res.json({ allowed: true });
});

// Security: Create registration token (validates registration password first)
router.post('/create-registration-token', authLimiter, async (req, res) => {
    try {
        const { registrationPassword } = req.body;
        const expectedRegistrationPassword = process.env.REGISTRATION_PASSWORD;
        
        if (!registrationPassword || registrationPassword !== expectedRegistrationPassword) {
            return res.status(403).json({ error: 'Invalid registration password' });
        }
        
        // Create a secure random token
        const token = crypto.randomBytes(32).toString('hex');
        await RegistrationToken.create({ token, isValid: true });
        
        res.json({ token });
    } catch (error) {
        console.error('Error creating registration token:', error);
        res.status(500).json({ error: 'Failed to create registration token' });
    }
});
router.post("/verify-email/:token", authController.verifyEmail);
router.post("/send-verification-email", authController.sendVerificationEmail);
router.post("/forgot-password", strictAuthLimiter, authController.forgotPassword);
router.post("/reset-password/:token", strictAuthLimiter, authController.resetPassword);
router.post("/prelogin", authController.preLogin);
router.post("/verify-prelogintoken", authController.verifyPreLogin);

// Google OAuth
router.get("/auth/google", authLimiter, (req, res, next) => {
    const { token } = req.query; // Now using token instead of regCode
    // Security: Validate redirect URI is from allowed origin
    const referer = req.get('Referer') || req.get('Origin');
    const allowedOrigins = config.getAllowedOrigins();
    
    if (referer && !allowedOrigins.some(origin => referer.startsWith(origin))) {
        return res.status(403).json({ error: 'Invalid redirect origin' });
    }
    
    // Pass token through state parameter
    const authOptions = {
        scope: ["profile", "email"],
        state: token ? JSON.stringify({ token }) : JSON.stringify({ isLogin: true })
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
