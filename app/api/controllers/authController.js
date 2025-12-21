import User from '../../models/User.js';
import { registerUser, loginUser, 
    sendUserVerificationEmail, verifyUserEmail, 
    forgotUserPassword, resetUserPassword, 
    preLoginUser, verifyPreLoginUser 
} from '../../services/authService.js';
import settingsService from "../../services/settingsService.js";
const register = async (req, res) => {
    try {
        const { username, email, password, registrationPassword} = req.body; // Adjust as per your frontend structure
        
        // Validate registration password
        const expectedRegistrationPassword = process.env.REGISTRATION_PASSWORD;
        if (!registrationPassword || registrationPassword !== expectedRegistrationPassword) {
            return res.status(403).json({ message: 'Invalid registration password' });
        }
        
        const user = await registerUser({ username, email, password });
        res.status(201).json({ _id: user._id, username: user.username, email: user.email, role: user.role });
    } catch (error) {
        console.log("auth controller", error.message, error.code);
        if (error.code === 409) {
            res.status(409).json({ message: 'Username or email already exists' });
        }
        else if (error.message === "Error sending email") {
            res.status(400).json({ message: 'Error sending email' });
        } else {
            res.status(500).json({ message: error.message });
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
        const { username, password } = req.body;
        const { user, token } = await loginUser({ username, password });
        console.log(user);
        if (user.emailVerified === false) {
            res.status(401).json({ message: 'Email not verified' });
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
        if (error.status === 401) {
            res.status(error.status).json({ message: error.message });
        } else
            res.status(401).json({ message: 'login failed' });
    }
};

const forgotPassword = async (req, res) => {
    const { email } = req.body;

    try {
        const { user, token } = await forgotUserPassword(email);
        res.status(200).json({ message: 'Password reset email sent successfully' });
    } catch (error) {
        console.log(error.message)
        if (error.message === 'User not found') {
            res.status(201).json({ error: 'User not found' });
        } else if (error.message === "Error sending email") {
            res.status(201).json({ error: 'Error sending email' });
        } else if (error.message.includes("This email is linked to")) {
            console.log("error 400:", error.message);
            res.status(201).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'Internal Server Error' });
        }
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
