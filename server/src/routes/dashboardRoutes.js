
import express from "express";

import {
  getDashboardSummary,
  getMonthlyTrends,
  getCategoryBreakdown,
  getBudgetOverview,
} from "../controllers/dashboardController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// All dashboard APIs require authentication.
router.use(protect);

router.get("/summary", getDashboardSummary);

router.get("/monthly-trends", getMonthlyTrends);

router.get("/category-breakdown", getCategoryBreakdown);

router.get("/budget-overview", getBudgetOverview);

export default router;
