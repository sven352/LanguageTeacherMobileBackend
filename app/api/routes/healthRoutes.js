import express from 'express';
import healthController from '../controllers/healthController.js';
import {verifyToken} from '../../utils/verifyToken.js';


const router = express.Router();

router.get('/health', verifyToken, healthController.checkHealth);
router.get('/test', healthController.checkHealth);

export default router;