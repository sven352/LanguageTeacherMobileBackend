import { registerUser, loginUser } from '../../services/authService.js';

const register = async (req, res) => {
    try {
        const { username, email, password} = req.body; // Adjust as per your frontend structure
        const user = await registerUser({ username, email, password });
        res.status(201).json({ _id: user._id, username: user.username, email: user.email, role: user.role });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { username, password } = req.body;
        const { user, token } = await loginUser({ username, password });
        res.json({
            accessToken: token,
            token_type: "bearer",
            roles: user.role,
            _id: user._id,
            username: user.username,
            email: user.email
        });
        console.log(user.username + " logged in")
    } catch (error) {
        if (error.status === 401) {
            res.status(error.status).json({ message: error.message });
        } else
            res.status(401).json({ message: 'login failed' });
    }
};

export default { register, login };
