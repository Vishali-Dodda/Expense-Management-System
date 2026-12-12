
import express from "express";
import {
  createTransaction,
  getTransactions,
  updateTransaction,
  deleteTransaction,
} from "../controllers/transactionController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Create a new transaction
router.post("/", protect, createTransaction);

// Get all transactions of the logged-in user
router.get("/", protect, getTransactions);

// Update an existing transaction
router.put("/:id", protect, updateTransaction);

// Delete an existing transaction
router.delete("/:id", protect, deleteTransaction);
export default router;
