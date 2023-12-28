import express from 'express';
import chatController from '../controllers/chatController.js';

const router = express.Router();

router.get('/reset', chatController.resetConversation);

export default router;