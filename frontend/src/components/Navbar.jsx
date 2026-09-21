import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = useNavigate();

  const token = localStorage.getItem("voyagecraft_token");

  const handleLogout = () => {
    localStorage.removeItem("voyagecraft_token");
    localStorage.removeItem("voyagecraft_user");

    setMenuOpen(false);

    navigate("/");
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <header className="navbar">

      <div className="nav-container">

        {/* Logo */}

        <Link
          to="/"
          className="brand"
          onClick={closeMenu}
        >

          <div className="brand-mark">
            V
          </div>

          <div className="brand-text">

            <div className="brand-name">
              Voyage<span>Craft</span>
            </div>

            <div className="brand-tagline">
              EXPLORE · BOOK · BELONG
            </div>

          </div>

        </Link>


        {/* Mobile menu button */}

        <button
          className="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
        >
          {menuOpen ? "×" : "☰"}
        </button>


        {/* Navigation */}

        <nav
          className={`nav-links ${
            menuOpen ? "open" : ""
          }`}
        >

          <Link
            to="/"
            onClick={closeMenu}
          >
            Home
          </Link>

          <Link
            to="/packages"
            onClick={closeMenu}
          >
            Packages
          </Link>

          {token && (
            <Link
              to="/my-bookings"
              onClick={closeMenu}
            >
              My Bookings
            </Link>
          )}


          {!token ? (
            <>

              <Link
                to="/login"
                className="nav-login"
                onClick={closeMenu}
              >
                Login
              </Link>

              <Link
                to="/register"
                className="nav-register"
                onClick={closeMenu}
              >
                Register
              </Link>

            </>
          ) : (
            <button
              className="nav-logout"
              onClick={handleLogout}
            >
              Logout
            </button>
          )}

        </nav>

      </div>

    </header>
  );
}

export default Navbar;