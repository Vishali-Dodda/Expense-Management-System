
import { useEffect, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  IndianRupee,
  PiggyBank,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import toast from "react-hot-toast";
import api from "../../services/api";

const COLORS = [
  "#6366f1",
  "#f59e0b",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f97316",
  "#64748b",
];

const formatCurrency = (amount = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatMonth = (month, year) =>
  new Date(year, month - 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    balance: 0,
    transactionCount: 0,
  });
  const [trends, setTrends] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState({
    totalBudget: 0,
    totalSpent: 0,
    remainingAmount: 0,
    percentageUsed: 0,
  });
  const [budgets, setBudgets] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        const currentDate = new Date();
        const month = currentDate.getMonth() + 1;
        const year = currentDate.getFullYear();

        const [
          summaryResponse,
          trendsResponse,
          categoriesResponse,
          budgetResponse,
        ] = await Promise.all([
          api.get(`/dashboard/summary?month=${month}&year=${year}`),
          api.get("/dashboard/monthly-trends?months=6"),
          api.get(
            `/dashboard/category-breakdown?month=${month}&year=${year}`
          ),
          api.get(
            `/dashboard/budget-overview?month=${month}&year=${year}`
          ),
        ]);

        setSummary(summaryResponse.data.summary);
        setTrends(
          trendsResponse.data.trends.map((item) => ({
            ...item,
            label: formatMonth(item.month, item.year),
          }))
        );
        setCategories(categoriesResponse.data.categories);
        setBudgetSummary(budgetResponse.data.summary);
        setBudgets(budgetResponse.data.budgets);
      } catch (error) {
        console.error("Dashboard loading error:", error);
        toast.error(
          error.response?.data?.message ||
            "Unable to load dashboard data."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const summaryCards = [
    {
      title: "Total Income",
      value: summary.totalIncome,
      icon: TrendingUp,
      className: "income",
      description: "Income this month",
    },
    {
      title: "Total Expenses",
      value: summary.totalExpenses,
      icon: TrendingDown,
      className: "expense",
      description: "Expenses this month",
    },
    {
      title: "Available Balance",
      value: summary.balance,
      icon: Wallet,
      className: "balance",
      description: "Income minus expenses",
    },
    {
      title: "Transactions",
      value: summary.transactionCount,
      icon: Receipt,
      className: "transactions",
      description: "Transactions this month",
      isCount: true,
    },
  ];

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner" />
        <p>Loading your financial overview...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Here's an overview of your financial activity.</p>
        </div>
      </div>

      <section className="summary-grid">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="summary-card" key={card.title}>
              <div className="summary-card-top">
                <div className={`summary-icon ${card.className}`}>
                  <Icon size={21} />
                </div>
                <span className="summary-card-label">{card.title}</span>
              </div>

              <h2>
                {card.isCount
                  ? card.value
                  : formatCurrency(card.value)}
              </h2>

              <p>{card.description}</p>
            </div>
          );
        })}
      </section>

      <section className="dashboard-charts-grid">
        <div className="dashboard-panel trends-panel">
          <div className="panel-heading">
            <div>
              <h2>Financial Trends</h2>
              <p>Income and expenses over the last 6 months</p>
            </div>
          </div>

          {trends.length === 0 ? (
            <div className="chart-empty">
              No monthly transaction data available.
            </div>
          ) : (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trends}
                  margin={{ top: 10, right: 15, left: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" />
                  <YAxis
                    tickFormatter={(value) =>
                      value >= 1000
                        ? `₹${value / 1000}k`
                        : `₹${value}`
                    }
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(value)}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="totalIncome"
                    name="Income"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="totalExpenses"
                    name="Expenses"
                    stroke="#ef4444"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="dashboard-panel category-panel">
          <div className="panel-heading">
            <div>
              <h2>Expense Breakdown</h2>
              <p>Spending by category this month</p>
            </div>
          </div>

          {categories.length === 0 ? (
            <div className="chart-empty">
              No expense categories to display yet.
            </div>
          ) : (
            <>
              <div className="pie-chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories}
                      dataKey="totalSpent"
                      nameKey="categoryName"
                      cx="50%"
                      cy="50%"
                      outerRadius={105}
                      innerRadius={58}
                      paddingAngle={3}
                    >
                      {categories.map((category, index) => (
                        <Cell
                          key={category.categoryId}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(value)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="category-legend">
                {categories.map((category, index) => (
                  <div
                    className="category-legend-item"
                    key={category.categoryId}
                  >
                    <div className="category-legend-name">
                      <span
                        className="category-dot"
                        style={{
                          backgroundColor:
                            COLORS[index % COLORS.length],
                        }}
                      />
                      <span>{category.categoryName}</span>
                    </div>
                    <strong>
                      {formatCurrency(category.totalSpent)}
                    </strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="dashboard-panel budget-panel">
        <div className="panel-heading">
          <div>
            <h2>Budget Overview</h2>
            <p>Monitor your monthly spending limits</p>
          </div>
          <div className="budget-heading-icon">
            <PiggyBank size={22} />
          </div>
        </div>

        {budgets.length === 0 ? (
          <div className="budget-empty">
            <div className="budget-empty-icon">
              <IndianRupee size={25} />
            </div>
            <div>
              <h3>No budgets created yet</h3>
              <p>
                Create a monthly budget to track your spending
                against your financial goals.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="budget-summary-grid">
              <div>
                <span>Total Budget</span>
                <strong>
                  {formatCurrency(budgetSummary.totalBudget)}
                </strong>
              </div>
              <div>
                <span>Total Spent</span>
                <strong>
                  {formatCurrency(budgetSummary.totalSpent)}
                </strong>
              </div>
              <div>
                <span>Remaining</span>
                <strong>
                  {formatCurrency(budgetSummary.remainingAmount)}
                </strong>
              </div>
              <div>
                <span>Budget Used</span>
                <strong>
                  {budgetSummary.percentageUsed}%
                </strong>
              </div>
            </div>

            <div className="budget-list">
              {budgets.map((budget) => {
                const percentage = Math.min(
                  budget.percentageUsed || 0,
                  100
                );

                return (
                  <div className="budget-item" key={budget._id}>
                    <div className="budget-item-top">
                      <strong>
                        {budget.category?.name ||
                          budget.categoryName ||
                          "Category"}
                      </strong>
                      <span>
                        {formatCurrency(budget.spentAmount)} /{" "}
                        {formatCurrency(budget.amount)}
                      </span>
                    </div>
                    <div className="budget-progress-track">
                      <div
                        className={`budget-progress-fill ${
                          percentage >= 100 ? "exceeded" : ""
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <p>
                      {budget.percentageUsed || 0}% used
                      {budget.exceeded ? " · Budget exceeded" : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default Dashboard;
