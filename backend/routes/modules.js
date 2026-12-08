import express from "express";
import auth from "../middleware/auth.js";

import {
  getModules,
  getModuleById,
  getModuleOptions,
} from "../controllers/moduleController.js";

const router = express.Router();

router.get("/", auth, getModules);
router.get("/options", auth, getModuleOptions);
router.get("/:id", auth, getModuleById);

export default router;