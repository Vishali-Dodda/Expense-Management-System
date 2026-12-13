
import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import Budget from "../models/Budget.js";

// Validate month and year query parameters
const getPeriod = (month, year) => {
  const now = new Date();

  const selectedMonth =
    month === undefined ? now.getUTCMonth() + 1 : Number(month);

  const selectedYear =
    year === undefined ? now.getUTCFullYear() : Number(year);

  if (
    !Number.isInteger(selectedMonth) ||
    selectedMonth < 1 ||
    selectedMonth > 12 ||
    !Number.isInteger(selectedYear) ||
    selectedYear < 2000 ||
    selectedYear > 2100
  ) {
    return null;
  }

  return {
    month: selectedMonth,
    year: selectedYear,
    startDate: new Date(
      Date.UTC(selectedYear, selectedMonth - 1, 1)
    ),
    endDate: new Date(
      Date.UTC(selectedYear, selectedMonth, 1)
    ),
  };
};

// GET DASHBOARD SUMMARY
export const getDashboardSummary = async (req, res) => {
  try {
    const period = getPeriod(req.query.month, req.query.year);

    if (!period) {
      return res.status(400).json({
        success: false,
        message: "Invalid month or year",
      });
    }

    const userId = new mongoose.Types.ObjectId(req.userId);

    const [summary] = await Transaction.aggregate([
      {
        $match: {
          userId,
          date: {
            $gte: period.startDate,
            $lt: period.endDate,
          },
        },
      },
      {
        $group: {
          _id: null,

          totalIncome: {
            $sum: {
              $cond: [
                { $eq: ["$type", "income"] },
                "$amount",
                0,
              ],
            },
          },

          totalExpenses: {
            $sum: {
              $cond: [
                { $eq: ["$type", "expense"] },
                "$amount",
                0,
              ],
            },
          },

          transactionCount: {
            $sum: 1,
          },
        },
      },
    ]);

    const totalIncome = summary?.totalIncome || 0;
    const totalExpenses = summary?.totalExpenses || 0;

    return res.status(200).json({
      success: true,
      period: {
        month: period.month,
        year: period.year,
      },
      summary: {
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        transactionCount: summary?.transactionCount || 0,
      },
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard summary",
    });
  }
};

// GET MONTHLY INCOME AND EXPENSE TRENDS
export const getMonthlyTrends = async (req, res) => {
  try {
    const months = req.query.months === undefined
      ? 6
      : Number(req.query.months);

    if (
      !Number.isInteger(months) ||
      months < 1 ||
      months > 12
    ) {
      return res.status(400).json({
        success: false,
        message: "Months must be an integer between 1 and 12",
      });
    }

    const now = new Date();

    const currentMonthStart = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        1
      )
    );

    const startDate = new Date(
      Date.UTC(
        currentMonthStart.getUTCFullYear(),
        currentMonthStart.getUTCMonth() - months + 1,
        1
      )
    );

    const endDate = new Date(
      Date.UTC(
        currentMonthStart.getUTCFullYear(),
        currentMonthStart.getUTCMonth() + 1,
        1
      )
    );

    const userId = new mongoose.Types.ObjectId(req.userId);

    const results = await Transaction.aggregate([
      {
        $match: {
          userId,
          date: {
            $gte: startDate,
            $lt: endDate,
          },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
          },

          totalIncome: {
            $sum: {
              $cond: [
                { $eq: ["$type", "income"] },
                "$amount",
                0,
              ],
            },
          },

          totalExpenses: {
            $sum: {
              $cond: [
                { $eq: ["$type", "expense"] },
                "$amount",
                0,
              ],
            },
          },
        },
      },
    ]);

    // Create all requested months, including months
    // without transactions.
    const resultMap = new Map();

    results.forEach((item) => {
      const key = `${item._id.year}-${item._id.month}`;

      resultMap.set(key, {
        totalIncome: item.totalIncome,
        totalExpenses: item.totalExpenses,
      });
    });

    const trends = [];

    for (let i = 0; i < months; i++) {
      const date = new Date(
        Date.UTC(
          startDate.getUTCFullYear(),
          startDate.getUTCMonth() + i,
          1
        )
      );

      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const key = `${year}-${month}`;

      const values = resultMap.get(key) || {
        totalIncome: 0,
        totalExpenses: 0,
      };

      trends.push({
        month,
        year,
        totalIncome: values.totalIncome,
        totalExpenses: values.totalExpenses,
        balance:
          values.totalIncome - values.totalExpenses,
      });
    }

    return res.status(200).json({
      success: true,
      months,
      trends,
    });
  } catch (error) {
    console.error("Monthly trends error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching monthly trends",
    });
  }
};

// GET CATEGORY-WISE SPENDING BREAKDOWN
export const getCategoryBreakdown = async (req, res) => {
  try {
    const period = getPeriod(req.query.month, req.query.year);

    if (!period) {
      return res.status(400).json({
        success: false,
        message: "Invalid month or year",
      });
    }

    const userId = new mongoose.Types.ObjectId(req.userId);

    const breakdown = await Transaction.aggregate([
      {
        $match: {
          userId,
          type: "expense",
          date: {
            $gte: period.startDate,
            $lt: period.endDate,
          },
        },
      },
      {
        $group: {
          _id: "$category",
          totalSpent: {
            $sum: "$amount",
          },
          transactionCount: {
            $sum: 1,
          },
        },
      },
      {
        $lookup: {
          from: "categories",
          let: {
            categoryId: "$_id",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$categoryId"] },
                    { $eq: ["$userId", userId] },
                    { $eq: ["$type", "expense"] },
                  ],
                },
              },
            },
            {
              $project: {
                name: 1,
                type: 1,
              },
            },
          ],
          as: "categoryDetails",
        },
      },
      {
        $unwind: "$categoryDetails",
      },
      {
        $sort: {
          totalSpent: -1,
        },
      },
    ]);

    const totalExpenses = breakdown.reduce(
      (total, item) => total + item.totalSpent,
      0
    );

    const categories = breakdown.map((item) => ({
      categoryId: item._id,
      categoryName: item.categoryDetails.name,
      totalSpent: item.totalSpent,
      transactionCount: item.transactionCount,
      percentage: totalExpenses > 0
        ? Number(
            (
              (item.totalSpent / totalExpenses) *
              100
            ).toFixed(2)
          )
        : 0,
    }));

    return res.status(200).json({
      success: true,
      period: {
        month: period.month,
        year: period.year,
      },
      totalExpenses,
      categories,
    });
  } catch (error) {
    console.error("Category breakdown error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching category breakdown",
    });
  }
};

// GET BUDGET UTILIZATION OVERVIEW
export const getBudgetOverview = async (req, res) => {
  try {
    const period = getPeriod(req.query.month, req.query.year);

    if (!period) {
      return res.status(400).json({
        success: false,
        message: "Invalid month or year",
      });
    }

    const userId = new mongoose.Types.ObjectId(req.userId);

    const budgets = await Budget.find({
      userId,
      month: period.month,
      year: period.year,
    }).populate("category", "name type");

    const categoryIds = budgets
      .filter((budget) => budget.category)
      .map((budget) => budget.category._id);

    const spending = categoryIds.length
      ? await Transaction.aggregate([
          {
            $match: {
              userId,
              type: "expense",
              category: { $in: categoryIds },
              date: {
                $gte: period.startDate,
                $lt: period.endDate,
              },
            },
          },
          {
            $group: {
              _id: "$category",
              totalSpent: {
                $sum: "$amount",
              },
            },
          },
        ])
      : [];

    const spendingMap = new Map();

    spending.forEach((item) => {
      spendingMap.set(
        item._id.toString(),
        item.totalSpent
      );
    });

    const budgetDetails = budgets.map((budget) => {
      const spentAmount = budget.category
        ? spendingMap.get(budget.category._id.toString()) || 0
        : 0;

      const remainingAmount = budget.amount - spentAmount;

      return {
        _id: budget._id,
        category: budget.category,
        budgetAmount: budget.amount,
        spentAmount,
        remainingAmount,
        percentageUsed: Number(
          ((spentAmount / budget.amount) * 100).toFixed(2)
        ),
        exceeded: spentAmount > budget.amount,
      };
    });

    const totalBudget = budgetDetails.reduce(
      (total, item) => total + item.budgetAmount,
      0
    );

    const totalSpent = budgetDetails.reduce(
      (total, item) => total + item.spentAmount,
      0
    );

    return res.status(200).json({
      success: true,
      period: {
        month: period.month,
        year: period.year,
      },
      summary: {
        totalBudget,
        totalSpent,
        remainingAmount: totalBudget - totalSpent,
        percentageUsed: totalBudget > 0
          ? Number(
              ((totalSpent / totalBudget) * 100).toFixed(2)
            )
          : 0,
      },
      budgets: budgetDetails,
    });
  } catch (error) {
    console.error("Budget overview error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching budget overview",
    });
  }
};
