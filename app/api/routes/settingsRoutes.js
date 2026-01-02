//settingsRoutes.js
import express from "express";
import settingsController from "../controllers/settingsController.js";
import { verifyToken } from "../../utils/verifyToken.js";

const router = express.Router();

router.get("/settings/getPrompt", verifyToken, settingsController.getPromptText);
router.put("/settings/savePrompt", verifyToken, settingsController.savePromptText); // New route for saving text
router.post("/settings/savePreferences", verifyToken, settingsController.savePreferences);
router.get("/settings/loadPreferences", verifyToken, settingsController.loadPreferences);

export default router;
