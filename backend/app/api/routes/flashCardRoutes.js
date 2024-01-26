import express from "express";
import flashCardController from "../controllers/flashCardController.js";

const router = express.Router();

// Define specific routes for login and register
router.post("/generateflashcards", flashCardController.generateFlashCards); // For registering

export default router;
