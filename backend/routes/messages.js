import express from "express";
import auth from "../middleware/auth.js";
import { getMessages, sendMessage, deleteMessage, reactToMessage, updateMessage, markMessagesSeen  } from "../controllers/messageController.js";

const router = express.Router();

router.get("/:conversationId", auth, getMessages);
router.post("/", auth, sendMessage);
router.delete("/:id", auth, deleteMessage);
router.post("/:id/reactions", auth, reactToMessage);
router.patch("/:id", auth, updateMessage);
router.patch("/conversation/:conversationId/seen", auth, markMessagesSeen);

export default router;