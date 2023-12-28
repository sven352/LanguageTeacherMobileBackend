
import jwt from 'jsonwebtoken';

// Middleware for Token Verification
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1]; // Assumes Bearer token
    if (!token) {
        return res.status(403).json({ message: "A token is required for authentication" });
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
    } catch (err) {
        return res.status(401).json({ message: "Invalid Token" });
    }
    return next();
};

export default verifyToken;