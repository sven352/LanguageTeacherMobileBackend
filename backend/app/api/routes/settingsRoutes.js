//settingsRoutes.js
import express from "express";
import settingsController from "../controllers/settingsController.js";

const router = express.Router();

router.get("/getPrompt", settingsController.getPromptText);

export default router;
