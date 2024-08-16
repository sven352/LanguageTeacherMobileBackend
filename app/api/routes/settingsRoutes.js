//settingsRoutes.js
import express from "express";
import settingsController from "../controllers/settingsController.js";
import { verifyToken } from "../../utils/verifyToken.js";

const router = express.Router();

router.get("/getPrompt", verifyToken, settingsController.getPromptText);
router.put("/savePrompt", verifyToken, settingsController.savePromptText); // New route for saving text

export default router;
