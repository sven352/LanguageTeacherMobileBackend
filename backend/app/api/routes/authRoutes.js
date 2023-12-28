import express from 'express';
import  authController from '../controllers/authController.js';

const router = express.Router();


// Define specific routes for login and register
router.post('/register', authController.register); // For registering
router.post('/login', authController.login); // For login

export default router;
