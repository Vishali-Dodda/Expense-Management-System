
import { LogOut, Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const Header = ({ onMenuClick }) => {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <header className="dashboard-header">
      <button
        className="mobile-menu-button"
        onClick={onMenuClick}
        aria-label="Toggle navigation"
      >
        <Menu size={22} />
      </button>

      <div className="header-title">
        <h2>Expense Management</h2>
        <p>Manage your finances in one place.</p>
      </div>

      <div className="header-actions">
        <div className="header-user">
          <div className="user-avatar">
            {user?.name?.charAt(0).toUpperCase() || "U"}
          </div>

          <div className="header-user-info">
            <strong>{user?.name || "User"}</strong>
            <span>{user?.email || ""}</span>
          </div>
        </div>

        <button
          className="logout-button"
          onClick={handleLogout}
          title="Logout"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Header;