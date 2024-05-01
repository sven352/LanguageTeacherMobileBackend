import express from "express";
import translationsController from "../controllers/translationsController.js";
import { verifyToken } from "../../utils/verifyToken.js";

const router = express.Router();

router.get("/translations/:lang", translationsController.getTranslations);

export default router