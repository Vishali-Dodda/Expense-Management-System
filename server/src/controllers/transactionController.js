
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";

// Create a new transaction

export const createTransaction = async (req, res) => {
  try {
    const {
      type,
      amount,
      category,
      description,
      date,
    } = req.body;

    // Validate required fields
    if (!type || !amount || !category) {
      return res.status(400).json({
        success: false,
        message: "Type, amount and category are required",
      });
    }

    // Validate transaction type
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Transaction type must be income or expense",
      });
    }

    // Validate amount
    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be a positive number",
      });
    }

    // Validate category ID
    if (
      typeof category !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(category)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    // Find category belonging to the logged-in user
    const existingCategory = await Category.findOne({
      _id: category,
      userId: req.userId,
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Ensure category type matches transaction type
    if (existingCategory.type !== type) {
      return res.status(400).json({
        success: false,
        message: "Category type must match transaction type",
      });
    }

    // Create transaction
    const transaction = await Transaction.create({
      userId: req.userId,
      type,
      amount,
      category: existingCategory._id,
      description,
      date,
    });
    await transaction.populate("category", "name type");
    return res.status(201).json({
      success: true,
      message: "Transaction created successfully",
      transaction,
    });

  } catch (error) {
    console.error("Create transaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while creating transaction",
    });
  }
};


// Get all transactions of the logged-in user
export const getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({
      userId: req.userId,
    })
      .populate("category", "name type")
      .sort({ date: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });

  } catch (error) {
    console.error("Get transactions error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching transactions",
    });
  }
};


// Update an existing transaction

export const updateTransaction = async (req, res) => {
  try {
    const { type, amount, category, description, date } = req.body;

    const updates = {};

    // Validate transaction type
    if (type !== undefined) {
      if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Transaction type must be income or expense",
        });
      }

      updates.type = type;
    }

    // Validate amount
    if (amount !== undefined) {
      if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Amount must be a positive number",
        });
      }

      updates.amount = amount;
    }

    // Validate description
    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string",
        });
      }

      updates.description = description.trim();
    }

    // Validate date
    if (date !== undefined) {
      updates.date = date;
    }

    // Find the existing transaction
    const existingTransaction = await Transaction.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!existingTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Validate category if provided
    if (category !== undefined) {
      if (
        typeof category !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(category)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      const existingCategory = await Category.findOne({
        _id: category,
        userId: req.userId,
      });

      if (!existingCategory) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }

      updates.category = existingCategory._id;
    }

    // Determine final transaction type and category
    const finalType = updates.type || existingTransaction.type;
    const finalCategoryId = updates.category || existingTransaction.category;

    const finalCategory = await Category.findOne({
      _id: finalCategoryId,
      userId: req.userId,
    });

    if (!finalCategory || finalCategory.type !== finalType) {
      return res.status(400).json({
        success: false,
        message: "Category type must match transaction type",
      });
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one valid field to update",
      });
    }

    const transaction = await Transaction.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.userId,
      },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );
    await transaction.populate("category", "name type");
    return res.status(200).json({
      success: true,
      message: "Transaction updated successfully",
      transaction,
    });

  } catch (error) {
    console.error("Update transaction error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating transaction",
    });
  }
};
 // Delete an existing transaction
export const deleteTransaction = async (req, res) => {
  try {
    // Find and delete only the logged-in user's transaction
    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    // Check whether transaction exists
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
    console.error("Delete transaction error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid transaction ID",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while deleting transaction",
    });
  }
};
