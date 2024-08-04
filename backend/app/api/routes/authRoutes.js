import express from 'express';
import  authController from '../controllers/authController.js';
import passport from 'passport';
import {generateToken} from '../../utils/hashUtil.js';

const router = express.Router();


// Define specific routes for login and register
router.post('/register', authController.register);
router.post('/login', authController.login);

// Google OAuth
router.get("/auth/google", passport.authenticate("google", { 
    scope: ["profile", "email"]
}));
router.get("/auth/google/redirect", passport.authenticate("google", { 
    failureRedirect: "/login",
    session: false
}), 
    (req, res) => {
        const token = generateToken(req.user);
        const user = {
            _id: req.user._id,
            username: req.user.username,
            email: req.user.email,
            roles: req.user.role,
            provider: req.user.provider,
            accessToken: token
        }
        console.log("User: ", user);

        const htmlWithEmbeddedJWT = `
        <html>
            <script>
                window.location.href = 'http://localhost:5173/';
                window.localStorage.setItem('user', '${JSON.stringify(user)}');
                console.log("localStorage: ", window.localStorage.getItem('user'));
                setTimeout(() => {
                    window.location.href = 'http://localhost:5173/home';
                }, 5000);
            </script>
        </html>
        `;
         res.send(htmlWithEmbeddedJWT)

        // console.log("Redirecting to frontend");
        // res.cookie('accessToken', token, { httpOnly: true });
        // res.redirect(`http://localhost:5173/home`);// successful authentication, redirect home
        // res.send(htmlWithEmbeddedJWT);
});

export default router;
