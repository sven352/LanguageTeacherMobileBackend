import express from 'express';
import chatController from '../controllers/chatController.js';
import {verifyToken} from '../../utils/verifyToken.js';


const router = express.Router();

router.get('/reset', verifyToken, chatController.resetConversation);

export default router;