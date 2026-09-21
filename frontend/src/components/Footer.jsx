import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="footer">

      <div className="container footer-simple">

        {/* Brand */}

        <div className="footer-brand-section">

          <Link to="/" className="footer-logo">
            Voyage<span>Craft</span>
          </Link>

          <p>
            Plan · Explore · Book · Belong
          </p>

        </div>


        {/* Implemented Pages */}

        <div className="footer-pages">

          <h4>EXPLORE</h4>

          <div className="footer-page-links">

            <Link to="/">
              Home
            </Link>

            <Link to="/packages">
              Packages
            </Link>

            <Link to="/login">
              Login
            </Link>

            <Link to="/register">
              Register
            </Link>

            <Link to="/my-bookings">
              My Bookings
            </Link>

          </div>

        </div>


        <div className="footer-pages">

          <h4>JOURNEY</h4>

          <div className="footer-page-links">

            <Link to="/packages">
              Discover
            </Link>

            <Link to="/packages">
              Explore
            </Link>

            <Link to="/my-bookings">
              Bookings
            </Link>

            <Link to="/my-bookings">
              My Journey
            </Link>

          </div>

        </div>

      </div>


      <div className="footer-bottom">

        <div className="container footer-bottom-inner">

          <span>
            © {new Date().getFullYear()} VoyageCraft
          </span>

          <span>
            Plan · Explore · Book · Belong
          </span>

        </div>

      </div>

    </footer>
  );
}

export default Footer;