// Authorization Routes
import express from "express";
import {
  changePasswordController,
  registerController,
  loginController,
  updateProfileController,
} from "../controllers/authController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import {
  apiRateLimit,
  authRateLimit,
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

router.post("/register", authRateLimit, registerController);
router.post("/login", authRateLimit, loginController);
router.patch(
  "/profile",
  authMiddleware,
  apiRateLimit,
  updateProfileController,
);
router.patch(
  "/password",
  authMiddleware,
  authRateLimit,
  changePasswordController,
);
router.get("/protected", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: " You have accessed a protected route.",
    userId: req.user.id,
  });
});

export default router;
