//settingsRoutes.js
import express from "express";
import settingsController from "../controllers/settingsController.js";
import { verifyToken } from "../../utils/verifyToken.js";

const router = express.Router();

router.get("/getPrompt", verifyToken, settingsController.getPromptText);
router.put("/savePrompt", verifyToken, settingsController.savePromptText); // New route for saving text
router.post("/savePreferences", verifyToken, settingsController.savePreferences);
router.get("/loadPreferences", verifyToken, settingsController.loadPreferences);

export default router;
