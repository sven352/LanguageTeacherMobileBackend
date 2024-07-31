import express from 'express';
import  authController from '../controllers/authController.js';
import passport from 'passport';

const router = express.Router();


// Define specific routes for login and register
router.post('/register', authController.register);
router.post('/login', authController.login);

// Google OAuth
router.get("/auth/google", passport.authenticate("google", { 
    scope: ["profile", "email"]
}));
router.get("/auth/google/redirect", passport.authenticate("google", { 
    failureRedirect: "/login"}), 
    (req, res) => {
        res.redirect("/");// successful authentication, redirect home
});

export default router;
