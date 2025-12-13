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
    } catch (err) {
        return res.status(401).json({ message: "Invalid Token" });
    }
    return next();
};

const verifyTokenSocket = (socket) => (packet, next) => {
    const {token, uiLanguage, studyLanguage} = socket.handshake.auth; 
    if (!token) {
        socket.emit('unauthorized');
        return next(new Error('Authentication error: missing token'));
    }
    try {
        console.log("Verify: studylanguage", studyLanguage, "uilanguage", uiLanguage)
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.decoded = decoded;
        
        // Only set languages on first verification (when they don't exist yet)
        // This prevents overwriting language changes made via updateStudyLanguage
        if (!socket.studyLanguage) {
            socket.studyLanguage = studyLanguage;
        }
        if (!socket.uiLanguage) {
            socket.uiLanguage = uiLanguage;
        }
        
        return next();
    } catch (err) {
        console.log('Authentication error', err)
        socket.emit('unauthorized');
        return next(new Error('Authentication error'));
    }
}

export { verifyToken, verifyTokenSocket };


