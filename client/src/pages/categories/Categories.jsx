
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Tags, X } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api";

const initialForm = {
  name: "",
  type: "expense",
};

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await api.get("/categories");
      setCategories(response.data.categories || []);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load categories"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEditModal = (category) => {
    setEditingId(category._id);
    setForm({
      name: category.name,
      type: category.type,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleChange = (event) => {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim()) {
      toast.error("Category name is required");
      return;
    }

    try {
      setSaving(true);

      if (editingId) {
        await api.put(`/categories/${editingId}`, {
          name: form.name.trim(),
          type: form.type,
        });
        toast.success("Category updated successfully");
      } else {
        await api.post("/categories", {
          name: form.name.trim(),
          type: form.type,
        });
        toast.success("Category created successfully");
      }

      closeModal();
      await fetchCategories();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save category"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    try {
      await api.delete(`/categories/${category._id}`);
      toast.success("Category deleted successfully");
      await fetchCategories();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Unable to delete this category"
      );
    }
  };

  const incomeCategories = categories.filter(
    (category) => category.type === "income"
  );

  const expenseCategories = categories.filter(
    (category) => category.type === "expense"
  );

  const renderCategorySection = (title, items, type) => (
    <section className="category-section">
      <div className="category-section-header">
        <div>
          <h3>{title}</h3>
          <p>{items.length} categories</p>
        </div>
        <span className={`category-count ${type}`}>
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="category-empty">
          No {type} categories found.
        </div>
      ) : (
        <div className="category-grid">
          {items.map((category) => (
            <div className="category-card" key={category._id}>
              <div className={`category-icon ${type}`}>
                <Tags size={20} />
              </div>

              <div className="category-card-info">
                <h4>{category.name}</h4>
                <span>{type === "income" ? "Income" : "Expense"}</span>
              </div>

              <div className="category-card-actions">
                <button
                  type="button"
                  onClick={() => openEditModal(category)}
                  title="Edit category"
                  aria-label={`Edit ${category.name}`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(category)}
                  title="Delete category"
                  aria-label={`Delete ${category.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="categories-page">
      <div className="page-heading">
        <div>
          <h1>Categories</h1>
          <p>Organize your income and expenses.</p>
        </div>

        <button className="primary-button" onClick={openAddModal}>
          <Plus size={18} />
          Add Category
        </button>
      </div>

      {loading ? (
        <div className="page-loading">Loading categories...</div>
      ) : (
        <>
          {renderCategorySection(
            "Income Categories",
            incomeCategories,
            "income"
          )}
          {renderCategorySection(
            "Expense Categories",
            expenseCategories,
            "expense"
          )}
        </>
      )}

      {modalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2>{editingId ? "Edit Category" : "Add Category"}</h2>
                <p>
                  {editingId
                    ? "Update your category details."
                    : "Create a new income or expense category."}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={closeModal}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="category-name">Category Name</label>
                <input
                  id="category-name"
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Food, Salary, Travel"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="category-type">Category Type</label>
                <select
                  id="category-type"
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Category"
                      : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Categories;
