import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const generateVerificationToken = async (size = 32) => {
    return crypto.randomBytes(size).toString('hex');
};

const hashPassword = async (password) => {
    return await bcrypt.hash(password, 10);
};

const verifyPassword = async (password, hashedPassword) => {
  return bcrypt.compare(password, hashedPassword);
};
const generateToken = (user) => {
    const jwtSecret = process.env.JWT_SECRET
    const jwtToken = jwt.sign(
        { 
            _id: user._id, 
            username: user.username, 
            role: user.role 
        },
        jwtSecret,
        // { expiresIn: '1h' } // TODO prolong expiration when user is active
    );
    return jwtToken
};

export { hashPassword, verifyPassword, generateToken, generateVerificationToken };