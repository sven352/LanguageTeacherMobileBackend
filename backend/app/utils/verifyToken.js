import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

// Middleware for Token Verification
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1]; // Assumes Bearer token
    if (!token) {
        return res.status(403).json({ message: "A token is required for authentication" });
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        console.log('decoded')
    } catch (err) {
        return res.status(401).json({ message: "Invalid Token" });
    }
    return next();
};

const verifyTokenSocket = (socket) => (packet, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        return next(new Error('Authentication error'));
    }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.decoded = decoded;
        console.log('decoded socket')
        return next();
    } catch (err) {
        console.log('Authentication error')
        socket.emit('unauthorized');
        return next(new Error('Authentication error'));
    }
}

export { verifyToken, verifyTokenSocket };


