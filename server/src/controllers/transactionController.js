
import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";

// Validate MongoDB ObjectId
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Validate date in YYYY-MM-DD format
const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

// Escape special characters in search input
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// CREATE TRANSACTION
export const createTransaction = async (req, res) => {
  try {
    const { type, amount, category, description, date } = req.body;

    if (!type || amount === undefined || !category) {
      return res.status(400).json({
        success: false,
        message: "Type, amount and category are required",
      });
    }

    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction type",
      });
    }

    const parsedAmount = Number(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be a positive number",
      });
    }

    if (!isValidId(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    if (date && Number.isNaN(new Date(date).getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction date",
      });
    }

    const categoryExists = await Category.findOne({
      _id: category,
      userId: req.userId,
    });

    if (!categoryExists) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    if (categoryExists.type !== type) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must match category type",
      });
    }

    const transaction = await Transaction.create({
      userId: req.userId,
      type,
      amount: parsedAmount,
      category,
      description,
      date: date || Date.now(),
    });

    await transaction.populate("category", "name type");

    return res.status(201).json({
      success: true,
      message: "Transaction created successfully",
      transaction,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create transaction",
      error: error.message,
    });
  }
};

// GET TRANSACTIONS WITH SEARCH, FILTERS, SORTING AND PAGINATION
export const getTransactions = async (req, res) => {
  try {
    const {
      search,
      type,
      category,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      sortBy = "date",
      order = "desc",
      page = "1",
      limit = "10",
    } = req.query;

    const filter = {
      userId: req.userId,
    };

    // Search by description
    if (search !== undefined) {
      if (typeof search !== "string" || search.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Search must be a string of at most 100 characters",
        });
      }

      if (search.trim()) {
        filter.description = {
          $regex: escapeRegex(search.trim()),
          $options: "i",
        };
      }
    }

    // Filter by transaction type
    if (type !== undefined) {
      if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Type must be income or expense",
        });
      }

      filter.type = type;
    }

    // Filter by category
    if (category !== undefined) {
      if (!isValidId(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      const categoryExists = await Category.findOne({
        _id: category,
        userId: req.userId,
      });

      if (!categoryExists) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }

      filter.category = category;
    }

    // Filter by date range
    if (startDate !== undefined || endDate !== undefined) {
      if (
        (startDate !== undefined && !isValidDate(startDate)) ||
        (endDate !== undefined && !isValidDate(endDate))
      ) {
        return res.status(400).json({
          success: false,
          message: "Dates must be valid and use YYYY-MM-DD format",
        });
      }

      if (startDate && endDate && startDate > endDate) {
        return res.status(400).json({
          success: false,
          message: "Start date cannot be after end date",
        });
      }

      filter.date = {};

      if (startDate) {
        filter.date.$gte = new Date(`${startDate}T00:00:00.000Z`);
      }

      if (endDate) {
        const exclusiveEndDate = new Date(
          `${endDate}T00:00:00.000Z`
        );

        exclusiveEndDate.setUTCDate(
          exclusiveEndDate.getUTCDate() + 1
        );

        filter.date.$lt = exclusiveEndDate;
      }
    }

    // Filter by amount range
    const amountFilter = {};

    if (minAmount !== undefined) {
      const min = Number(minAmount);

      if (!Number.isFinite(min) || min < 0) {
        return res.status(400).json({
          success: false,
          message: "Minimum amount must be a valid non-negative number",
        });
      }

      amountFilter.$gte = min;
    }

    if (maxAmount !== undefined) {
      const max = Number(maxAmount);

      if (!Number.isFinite(max) || max < 0) {
        return res.status(400).json({
          success: false,
          message: "Maximum amount must be a valid non-negative number",
        });
      }

      amountFilter.$lte = max;
    }

    if (
      amountFilter.$gte !== undefined &&
      amountFilter.$lte !== undefined &&
      amountFilter.$gte > amountFilter.$lte
    ) {
      return res.status(400).json({
        success: false,
        message: "Minimum amount cannot exceed maximum amount",
      });
    }

    if (Object.keys(amountFilter).length > 0) {
      filter.amount = amountFilter;
    }

    // Validate sorting
    if (!["date", "amount", "createdAt"].includes(sortBy)) {
      return res.status(400).json({
        success: false,
        message: "sortBy must be date, amount or createdAt",
      });
    }

    if (!["asc", "desc"].includes(order)) {
      return res.status(400).json({
        success: false,
        message: "Order must be asc or desc",
      });
    }

    const sortOrder = order === "asc" ? 1 : -1;

    const sort = {
      [sortBy]: sortOrder,
    };

    // Add a secondary sort for consistent results
    if (sortBy !== "createdAt") {
      sort.createdAt = -1;
    }

    // Validate pagination
    const currentPage = Number(page);
    const pageLimit = Number(limit);

    if (
      !Number.isInteger(currentPage) ||
      currentPage < 1 ||
      !Number.isInteger(pageLimit) ||
      pageLimit < 1 ||
      pageLimit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and limit must be between 1 and 100",
      });
    }

    const skip = (currentPage - 1) * pageLimit;

    // Fetch transactions and total count together
    const [transactions, totalTransactions] = await Promise.all([
      Transaction.find(filter)
        .populate("category", "name type")
        .sort(sort)
        .skip(skip)
        .limit(pageLimit),

      Transaction.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalTransactions / pageLimit);

    return res.status(200).json({
      success: true,
      transactions,
      pagination: {
        currentPage,
        totalPages,
        totalTransactions,
        limit: pageLimit,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1 && totalPages > 0,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
      error: error.message,
    });
  }
};

// UPDATE TRANSACTION
export const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, amount, category, description, date } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID",
      });
    }

    const existingTransaction = await Transaction.findOne({
      _id: id,
      userId: req.userId,
    });

    if (!existingTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    const updates = {};

    if (type !== undefined) {
      if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid transaction type",
        });
      }

      updates.type = type;
    }

    if (amount !== undefined) {
      const parsedAmount = Number(amount);

      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "Amount must be a positive number",
        });
      }

      updates.amount = parsedAmount;
    }

    if (category !== undefined) {
      if (!isValidId(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      const categoryExists = await Category.findOne({
        _id: category,
        userId: req.userId,
      });

      if (!categoryExists) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }

      updates.category = category;
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }

      updates.description = description;
    }

    if (date !== undefined) {
      if (Number.isNaN(new Date(date).getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid transaction date",
        });
      }

      updates.date = date;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update",
      });
    }

    const finalType = updates.type || existingTransaction.type;
    const finalCategory = updates.category || existingTransaction.category;

    const categoryForValidation = await Category.findOne({
      _id: finalCategory,
      userId: req.userId,
    });

    if (!categoryForValidation) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    if (categoryForValidation.type !== finalType) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must match category type",
      });
    }

    const updatedTransaction = await Transaction.findOneAndUpdate(
      {
        _id: id,
        userId: req.userId,
      },
      { $set: updates },
      {
          returnDocument: "after",
        runValidators: true,
      }
    ).populate("category", "name type");

    return res.status(200).json({
      success: true,
      message: "Transaction updated successfully",
      transaction: updatedTransaction,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update transaction",
      error: error.message,
    });
  }
};

// DELETE TRANSACTION
export const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID",
      });
    }

    const transaction = await Transaction.findOneAndDelete({
      _id: id,
      userId: req.userId,
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete transaction",
      error: error.message,
    });
  }
};
