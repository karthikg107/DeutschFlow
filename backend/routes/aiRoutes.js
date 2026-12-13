import express from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { handleMessage } from "../controllers/aiController.js";
import { transcribeAudio } from "../controllers/transcribeController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Keyed by user id (not IP) so a single logged-in account can't bypass the
// limit by rotating IPs, and shared IPs (offices, mobile carriers) aren't
// punished for one user's activity.
const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip),
  message: {
    message: "Too many requests. Please wait a moment and try again.",
  },
});

router.post("/chat", protect, aiChatLimiter, handleMessage);

router.post(
  "/transcribe",
  protect,
  aiChatLimiter,
  express.raw({ type: "audio/*", limit: "5mb" }),
  transcribeAudio
);

export default router;