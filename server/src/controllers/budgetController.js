
import mongoose from "mongoose";
import Budget from "../models/Budget.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";

// Validate MongoDB ObjectId format
const isValidId = (id) => {
  return (
    typeof id === "string" &&
    /^[a-fA-F0-9]{24}$/.test(id)
  );
};

// Validate positive amount
const isValidAmount = (amount) => {
  return (
    typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount > 0
  );
};

// Validate month and year
const isValidMonth = (month) => {
  return Number.isInteger(month) && month >= 1 && month <= 12;
};

const isValidYear = (year) => {
  return Number.isInteger(year) && year >= 2000 && year <= 2100;
};

// Check that the category belongs to the user
// and is an expense category.
const validateExpenseCategory = async (categoryId, userId) => {
  if (!isValidId(categoryId)) {
    return {
      valid: false,
      status: 400,
      message: "Invalid category ID",
    };
  }

  const category = await Category.findOne({
    _id: categoryId,
    userId,
  });

  if (!category) {
    return {
      valid: false,
      status: 404,
      message: "Category not found",
    };
  }

  if (category.type !== "expense") {
    return {
      valid: false,
      status: 400,
      message: "Budgets can only be created for expense categories",
    };
  }

  return {
    valid: true,
    category,
  };
};

// Calculate spending for a list of budgets.
// Uses one aggregation query for all supplied budgets.
const addSpendingDetails = async (userId, budgets) => {
  if (budgets.length === 0) {
    return [];
  }

  const categoryIds = budgets.map((budget) => {
    return budget.category?._id || budget.category;
  });

  const startDates = budgets.map((budget) =>
    new Date(Date.UTC(budget.year, budget.month - 1, 1))
  );

  const endDates = budgets.map((budget) =>
    new Date(Date.UTC(budget.year, budget.month, 1))
  );

  const earliestDate = new Date(
    Math.min(...startDates.map((date) => date.getTime()))
  );

  const latestDate = new Date(
    Math.max(...endDates.map((date) => date.getTime()))
  );

  const spending = await Transaction.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        type: "expense",
        category: { $in: categoryIds },
        date: {
          $gte: earliestDate,
          $lt: latestDate,
        },
      },
    },
    {
      $group: {
        _id: {
          category: "$category",
          year: { $year: "$date" },
          month: { $month: "$date" },
        },
        totalSpent: { $sum: "$amount" },
      },
    },
  ]);

  const spendingMap = new Map();

  spending.forEach((item) => {
    const key = `${item._id.category}-${item._id.year}-${item._id.month}`;

    spendingMap.set(key, item.totalSpent);
  });

  return budgets.map((budget) => {
    const budgetObject = budget.toObject
      ? budget.toObject()
      : budget;

    const categoryId =
      budgetObject.category?._id || budgetObject.category;

    const key = `${categoryId}-${budgetObject.year}-${budgetObject.month}`;

    const spentAmount = spendingMap.get(key) || 0;
    const remainingAmount = budgetObject.amount - spentAmount;

    const percentageUsed = Number(
      ((spentAmount / budgetObject.amount) * 100).toFixed(2)
    );

    return {
      ...budgetObject,
      spentAmount,
      remainingAmount,
      percentageUsed,
    };
  });
};

// CREATE BUDGET
export const createBudget = async (req, res) => {
  try {
    const { category, amount, month, year } = req.body;

    if (
      category === undefined ||
      amount === undefined ||
      month === undefined ||
      year === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Category, amount, month, and year are required",
      });
    }

    if (!isValidAmount(amount)) {
      return res.status(400).json({
        success: false,
        message: "Budget amount must be a positive number",
      });
    }

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Month must be an integer between 1 and 12",
      });
    }

    if (!isValidYear(year)) {
      return res.status(400).json({
        success: false,
        message: "Year must be between 2000 and 2100",
      });
    }

    const categoryCheck = await validateExpenseCategory(
      category,
      req.userId
    );

    if (!categoryCheck.valid) {
      return res.status(categoryCheck.status).json({
        success: false,
        message: categoryCheck.message,
      });
    }

    const budget = await Budget.create({
      userId: req.userId,
      category: categoryCheck.category._id,
      amount,
      month,
      year,
    });

    await budget.populate("category", "name type");

    const [budgetWithSpending] = await addSpendingDetails(
      req.userId,
      [budget]
    );

    return res.status(201).json({
      success: true,
      message: "Budget created successfully",
      budget: budgetWithSpending,
    });
  } catch (error) {
    console.error("Create budget error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A budget already exists for this category and period",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating budget",
    });
  }
};

// GET BUDGETS
export const getBudgets = async (req, res) => {
  try {
    let { month, year } = req.query;

    // Default to the current UTC month and year
    if (month === undefined && year === undefined) {
      const now = new Date();

      month = now.getUTCMonth() + 1;
      year = now.getUTCFullYear();
    } else if (month === undefined || year === undefined) {
      return res.status(400).json({
        success: false,
        message: "Both month and year must be provided together",
      });
    } else {
      month = Number(month);
      year = Number(year);
    }

    if (!isValidMonth(month) || !isValidYear(year)) {
      return res.status(400).json({
        success: false,
        message: "Invalid month or year",
      });
    }

    const budgets = await Budget.find({
      userId: req.userId,
      month,
      year,
    })
      .populate("category", "name type")
      .sort({ createdAt: -1 });

    const budgetsWithSpending = await addSpendingDetails(
      req.userId,
      budgets
    );

    return res.status(200).json({
      success: true,
      count: budgetsWithSpending.length,
      budgets: budgetsWithSpending,
    });
  } catch (error) {
    console.error("Get budgets error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching budgets",
    });
  }
};

// UPDATE BUDGET
export const updateBudget = async (req, res) => {
  try {
    const { category, amount, month, year } = req.body;

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget ID",
      });
    }

    const existingBudget = await Budget.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!existingBudget) {
      return res.status(404).json({
        success: false,
        message: "Budget not found",
      });
    }

    const updates = {};

    if (amount !== undefined) {
      if (!isValidAmount(amount)) {
        return res.status(400).json({
          success: false,
          message: "Budget amount must be a positive number",
        });
      }

      updates.amount = amount;
    }

    if (month !== undefined) {
      if (!isValidMonth(month)) {
        return res.status(400).json({
          success: false,
          message: "Month must be an integer between 1 and 12",
        });
      }

      updates.month = month;
    }

    if (year !== undefined) {
      if (!isValidYear(year)) {
        return res.status(400).json({
          success: false,
          message: "Year must be between 2000 and 2100",
        });
      }

      updates.year = year;
    }

    if (category !== undefined) {
      const categoryCheck = await validateExpenseCategory(
        category,
        req.userId
      );

      if (!categoryCheck.valid) {
        return res.status(categoryCheck.status).json({
          success: false,
          message: categoryCheck.message,
        });
      }

      updates.category = categoryCheck.category._id;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one valid field to update",
      });
    }

    const budget = await Budget.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.userId,
      },
      { $set: updates },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).populate("category", "name type");

    const [budgetWithSpending] = await addSpendingDetails(
      req.userId,
      [budget]
    );

    return res.status(200).json({
      success: true,
      message: "Budget updated successfully",
      budget: budgetWithSpending,
    });
  } catch (error) {
    console.error("Update budget error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A budget already exists for this category and period",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating budget",
    });
  }
};

// DELETE BUDGET
export const deleteBudget = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid budget ID",
      });
    }

    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: "Budget not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Budget deleted successfully",
    });
  } catch (error) {
    console.error("Delete budget error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting budget",
    });
  }
};
