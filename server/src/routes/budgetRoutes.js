
import express from "express";

import {
  createBudget,
  getBudgets,
  updateBudget,
  deleteBudget,
} from "../controllers/budgetController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all budget routes
router.use(protect);

// Create a budget
router.post("/", createBudget);

// Get budgets for a month and year
router.get("/", getBudgets);

// Update a budget
router.put("/:id", updateBudget);

// Delete a budget
router.delete("/:id", deleteBudget);

export default router;
