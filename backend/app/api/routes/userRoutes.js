import express from 'express';
import userController from '../controllers/userController.js';
import {verifyToken} from '../../utils/verifyToken.js';

const router = express.Router();

router.get('/user', verifyToken, userController.getUserDetails);

export default router;