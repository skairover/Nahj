import express from "express";
import auth from "../middleware/auth.js";

import {
  createQuestion,
  getQuestionById,
  getQuestions,
  likeQuestion,
unlikeQuestion,
  updateQuestion,
  deleteQuestion,
} from "../controllers/questionController.js";

import {
  getAnswers,
  createAnswer,
  likeAnswer,
  unlikeAnswer,
    updateAnswer,
  deleteAnswer,
  
} from "../controllers/answerController.js";
import {
  getAnswerComments,
  createAnswerComment,
  deleteAnswerComment,
} from "../controllers/answerCommentController.js";

const router = express.Router();

router.get("/", auth, getQuestions);
router.post("/", auth, createQuestion);
router.patch("/:id", auth, updateQuestion);
router.delete("/:id", auth, deleteQuestion);

router.get("/:questionId/answers", auth, getAnswers);
router.post("/:questionId/answers", auth, createAnswer);
router.patch("/answers/:answerId", auth, updateAnswer);
router.delete("/answers/:answerId", auth, deleteAnswer);

router.post("/answers/:answerId/like", auth, likeAnswer);
router.delete("/answers/:answerId/like", auth, unlikeAnswer);


router.post("/:id/like", auth, likeQuestion);
router.delete("/:id/like", auth, unlikeQuestion);
router.get(
  "/answers/:answerId/comments",
  auth,
  getAnswerComments
);

router.post(
  "/answers/:answerId/comments",
  auth,
  createAnswerComment
);

router.delete(
  "/answers/comments/:commentId",
  auth,
  deleteAnswerComment
);

router.get("/:id", auth, getQuestionById);

export default router;