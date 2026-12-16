
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";

// Create a new category
export const createCategory = async (req, res) => {
  try {
    const { name, type } = req.body;

    // Validate required fields
    if (
        typeof name !== "string" ||
        !name.trim() ||
        !type
    ) {
    return res.status(400).json({
        success: false,
        message: "Valid category name and type are required",
    });
    }

    // Validate category type
    if (!["income", "expense"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Category type must be income or expense",
      });
    }

    // Check for duplicate category
    const existingCategory = await Category.findOne({
      userId: req.userId,
      name: name.trim(),
      type,
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category already exists",
      });
    }

    // Create category for the logged-in user
    const category = await Category.create({
      userId: req.userId,
      name: name.trim(),
      type,
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });

  } catch (error) {
    console.error("Create category error:", error);

    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Category already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating category",
    });
  }
};


// Get all categories of the logged-in user
export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({
      userId: req.userId,
    }).sort({ type: 1, name: 1 });

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });

  } catch (error) {
    console.error("Get categories error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching categories",
    });
  }
};


// Update an existing category
export const updateCategory = async (req, res) => {
  try {
    const { name, type } = req.body;

    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Category name cannot be empty",
        });
      }

      updates.name = name.trim();
    }

    if (type !== undefined) {
      if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
          success: false,
          message: "Category type must be income or expense",
        });
      }

      updates.type = type;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid field to update",
      });
    }


    const existingCategory = await Category.findOne({
    _id: req.params.id,
    userId: req.userId,
    });

    if (!existingCategory) {
    return res.status(404).json({
        success: false,
        message: "Category not found",
    });
    }

    // Prevent changing category type when transactions use it
    if (
    updates.type !== undefined &&
    updates.type !== existingCategory.type
    ) {
    const existingTransaction = await Transaction.exists({
        category: existingCategory._id,
        userId: req.userId,
    });

    if (existingTransaction) {
        return res.status(409).json({
        success: false,
        message: "Cannot change category type because transactions are using it",
        });
    }
    }

    const category = await Category.findOneAndUpdate(
    {
        _id: req.params.id,
        userId: req.userId,
    },
    { $set: updates },
    {
        Document: "after",
        runValidators: true,
    }
    );


    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });

  } catch (error) {
    console.error("Update category error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Category already exists",
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating category",
    });
  }
};


// Delete an existing category

export const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Check whether transactions use this category
    const existingTransaction = await Transaction.exists({
      category: category._id,
      userId: req.userId,
    });

    if (existingTransaction) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete category because transactions are using it",
      });
    }

    await Category.deleteOne({
      _id: category._id,
      userId: req.userId,
    });

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });

  } catch (error) {
    console.error("Delete category error:", error);

    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while deleting category",
    });
  }
};
