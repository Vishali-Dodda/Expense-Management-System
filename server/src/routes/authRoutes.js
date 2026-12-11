
import express from "express";
import protect from "../middleware/authMiddleware.js";
import {
  registerUser,
  loginUser,
} from "../controllers/authController.js";

const router = express.Router();

// User registration
router.post("/register", registerUser);

// User login
router.post("/login", loginUser);

// Protected test route
router.get("/profile", protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authentication successful",
    userId: req.userId,
  });
});
export default router;
