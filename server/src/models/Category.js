
import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: ["income", "expense"],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate category names for the same user and type
categorySchema.index(
  { userId: 1, type: 1, name: 1 },
  { unique: true }
);

const Category = mongoose.model("Category", categorySchema);

export default Category;
