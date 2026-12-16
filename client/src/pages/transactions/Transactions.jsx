
import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api";

const initialForm = {
  type: "expense",
  amount: "",
  category: "",
  description: "",
  date: new Date().toISOString().slice(0, 10),
};

const formatCurrency = (amount = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalTransactions: 0,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  // Load categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.get("/categories");
        setCategories(response.data.categories || []);
      } catch (error) {
        console.error("Category loading error:", error);
        toast.error("Unable to load categories.");
      }
    };

    fetchCategories();
  }, []);

  // Load transactions whenever filters or page changes
  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        setLoading(true);

        const params = {
          page,
          limit: 10,
        };

        if (search.trim()) params.search = search.trim();
        if (typeFilter) params.type = typeFilter;
        if (categoryFilter) params.category = categoryFilter;

        const response = await api.get("/transactions", { params });

        setTransactions(response.data.transactions || []);
        setPagination(
          response.data.pagination || {
            currentPage: 1,
            totalPages: 1,
            totalTransactions: 0,
            limit: 10,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
      } catch (error) {
        console.error("Transaction loading error:", error);
        toast.error(
          error.response?.data?.message ||
            "Unable to load transactions."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, [page, search, typeFilter, categoryFilter]);

  const filteredCategories = categories.filter(
    (category) => category.type === form.type
  );

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...initialForm,
      date: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const openEditModal = (transaction) => {
    setEditingId(transaction._id);
    setForm({
      type: transaction.type,
      amount: transaction.amount,
      category: transaction.category?._id || "",
      description: transaction.description || "",
      date: transaction.date
        ? transaction.date.slice(0, 10)
        : "",
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "type" ? { category: "" } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.amount || Number(form.amount) <= 0) {
      toast.error("Enter a valid transaction amount.");
      return;
    }

    if (!form.category) {
      toast.error("Please select a category.");
      return;
    }

    if (!form.date) {
      toast.error("Please select a transaction date.");
      return;
    }

    const payload = {
      type: form.type,
      amount: Number(form.amount),
      category: form.category,
      description: form.description.trim(),
      date: form.date,
    };

    try {
      setSaving(true);

      if (editingId) {
        await api.put(`/transactions/${editingId}`, payload);
        toast.success("Transaction updated successfully.");
      } else {
        await api.post("/transactions", payload);
        toast.success("Transaction added successfully.");
      }

      setModalOpen(false);
      setEditingId(null);
      setForm(initialForm);
      setPage(1);

      // Refresh current list after saving
      const params = { page: 1, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;

      const response = await api.get("/transactions", { params });
      setTransactions(response.data.transactions || []);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Transaction save error:", error);
      toast.error(
        error.response?.data?.message ||
          "Unable to save transaction."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (transactionId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this transaction?"
    );

    if (!confirmed) return;

    try {
      await api.delete(`/transactions/${transactionId}`);
      toast.success("Transaction deleted successfully.");

      const nextPage =
        transactions.length === 1 && page > 1
          ? page - 1
          : page;

      setPage(nextPage);

      if (nextPage === page) {
        const params = { page, limit: 10 };
        if (search.trim()) params.search = search.trim();
        if (typeFilter) params.type = typeFilter;
        if (categoryFilter) params.category = categoryFilter;

        const response = await api.get("/transactions", { params });
        setTransactions(response.data.transactions || []);
        setPagination(response.data.pagination);
      }
    } catch (error) {
      console.error("Transaction delete error:", error);
      toast.error(
        error.response?.data?.message ||
          "Unable to delete transaction."
      );
    }
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleTypeFilterChange = (event) => {
    setTypeFilter(event.target.value);
    setCategoryFilter("");
    setPage(1);
  };

  const handleCategoryFilterChange = (event) => {
    setCategoryFilter(event.target.value);
    setPage(1);
  };

  const filterCategories = categories.filter(
    (category) =>
      !typeFilter || category.type === typeFilter
  );

  return (
    <div className="transactions-page">
      <div className="page-heading transactions-heading">
        <div>
          <h1>Transactions</h1>
          <p>Track and manage your income and expenses.</p>
        </div>

        <button
          className="primary-button"
          onClick={openAddModal}
        >
          <Plus size={18} />
          <span>Add Transaction</span>
        </button>
      </div>

      <div className="transaction-summary-bar">
        <div className="transaction-summary-icon">
          <Receipt size={21} />
        </div>
        <div>
          <strong>{pagination.totalTransactions || 0}</strong>
          <span>Total transactions found</span>
        </div>
      </div>

      <section className="transactions-panel">
        <div className="transaction-filters">
          <div className="transaction-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by description..."
              value={search}
              onChange={handleSearchChange}
            />
          </div>

          <select
            value={typeFilter}
            onChange={handleTypeFilterChange}
            aria-label="Filter by transaction type"
          >
            <option value="">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>

          <select
            value={categoryFilter}
            onChange={handleCategoryFilterChange}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {filterCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="transaction-table-wrapper">
          <table className="transaction-table">
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Category</th>
                <th>Date</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="table-message">
                    Loading transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan="6" className="table-message">
                    No transactions found. Try changing your filters
                    or add a new transaction.
                  </td>
                </tr>
              ) : (
                transactions.map((transaction) => (
                  <tr key={transaction._id}>
                    <td>
                      <div className="transaction-description">
                        <div
                          className={`transaction-type-icon ${
                            transaction.type
                          }`}
                        >
                          {transaction.type === "income" ? (
                            <ArrowDownLeft size={18} />
                          ) : (
                            <ArrowUpRight size={18} />
                          )}
                        </div>
                        <div>
                          <strong>
                            {transaction.description || "Untitled"}
                          </strong>
                          <span>
                            {transaction.type === "income"
                              ? "Money received"
                              : "Money spent"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="category-pill">
                        {transaction.category?.name || "Uncategorized"}
                      </span>
                    </td>

                    <td className="transaction-date">
                      {formatDate(transaction.date)}
                    </td>

                    <td>
                      <span
                        className={`transaction-badge ${transaction.type}`}
                      >
                        {transaction.type}
                      </span>
                    </td>

                    <td>
                      <strong
                        className={`transaction-amount ${transaction.type}`}
                      >
                        {transaction.type === "income" ? "+" : "-"}
                        {formatCurrency(transaction.amount)}
                      </strong>
                    </td>

                    <td>
                      <div className="transaction-actions">
                        <button
                          className="icon-action edit"
                          title="Edit transaction"
                          onClick={() => openEditModal(transaction)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          className="icon-action delete"
                          title="Delete transaction"
                          onClick={() =>
                            handleDelete(transaction._id)
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="transaction-pagination">
          <span>
            Showing {transactions.length > 0 ? (page - 1) * 10 + 1 : 0}
            {" - "}
            {(page - 1) * 10 + transactions.length} of{" "}
            {pagination.totalTransactions || 0} transactions
          </span>

          <div className="pagination-controls">
            <button
              disabled={!pagination.hasPrevPage || loading}
              onClick={() => setPage((previous) => previous - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>

            <span>
              Page {pagination.currentPage || 1} of{" "}
              {pagination.totalPages || 1}
            </span>

            <button
              disabled={!pagination.hasNextPage || loading}
              onClick={() => setPage((previous) => previous + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {modalOpen && (
        <div
          className="transaction-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="transaction-modal">
            <div className="transaction-modal-header">
              <div>
                <h2>
                  {editingId ? "Edit Transaction" : "Add Transaction"}
                </h2>
                <p>
                  {editingId
                    ? "Update your transaction details."
                    : "Enter the details of your transaction."}
                </p>
              </div>

              <button
                className="modal-close-button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="transaction-form-group">
                <label>Transaction Type</label>
                <div className="transaction-type-selector">
                  <button
                    type="button"
                    className={
                      form.type === "expense" ? "selected expense" : ""
                    }
                    onClick={() =>
                      setForm((previous) => ({
                        ...previous,
                        type: "expense",
                        category: "",
                      }))
                    }
                  >
                    <ArrowUpRight size={18} />
                    Expense
                  </button>

                  <button
                    type="button"
                    className={
                      form.type === "income" ? "selected income" : ""
                    }
                    onClick={() =>
                      setForm((previous) => ({
                        ...previous,
                        type: "income",
                        category: "",
                      }))
                    }
                  >
                    <ArrowDownLeft size={18} />
                    Income
                  </button>
                </div>
              </div>

              <div className="transaction-form-group">
                <label htmlFor="transaction-amount">Amount (₹)</label>
                <input
                  id="transaction-amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Enter amount"
                  value={form.amount}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="transaction-form-group">
                <label htmlFor="transaction-category">Category</label>
                <select
                  id="transaction-category"
                  name="category"
                  value={form.category}
                  onChange={handleFormChange}
                  required
                >
                  <option value="">Select category</option>
                  {filteredCategories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {filteredCategories.length === 0 && (
                  <small>
                    No categories available for this transaction type.
                    Create one from the Categories page first.
                  </small>
                )}
              </div>

              <div className="transaction-form-group">
                <label htmlFor="transaction-description">
                  Description
                </label>
                <input
                  id="transaction-description"
                  name="description"
                  type="text"
                  placeholder="What was this transaction for?"
                  value={form.description}
                  onChange={handleFormChange}
                />
              </div>

              <div className="transaction-form-group">
                <label htmlFor="transaction-date">Date</label>
                <input
                  id="transaction-date"
                  name="date"
                  type="date"
                  value={form.date}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="transaction-form-actions">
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
                  disabled={saving || filteredCategories.length === 0}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transactions;
