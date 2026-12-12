
import express from "express";

import {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// All category routes require authentication
router.use(protect);

// Create a category
router.post("/", createCategory);

// Get all categories
router.get("/", getCategories);

// Update a category
router.put("/:id", updateCategory);

// Delete a category
router.delete("/:id", deleteCategory);

export default router;
