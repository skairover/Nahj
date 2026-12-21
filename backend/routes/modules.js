import express from "express";
import auth from "../middleware/auth.js";

import {
  getModules,
  getModuleById,
  getModuleOptions,
    getModuleStudents,
} from "../controllers/moduleController.js";

const router = express.Router();

router.get("/", auth, getModules);
router.get("/options", auth, getModuleOptions);
router.get("/:id/students", auth, getModuleStudents);
router.get("/:id", auth, getModuleById);

export default router;