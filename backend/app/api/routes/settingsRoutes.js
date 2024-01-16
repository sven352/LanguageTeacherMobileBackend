//settingsRoutes.js
import express from "express";
import settingsController from "../controllers/settingsController.js";

const router = express.Router();

router.get("/getPrompt", settingsController.getPromptText);
router.put("/savePrompt", settingsController.savePromptText); // New route for saving text

export default router;
