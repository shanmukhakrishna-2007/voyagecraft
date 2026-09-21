import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import Loading from "../components/Loading";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const from = location.state?.from || "/packages";

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (error) {
      setError("");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    if (!form.email.trim() || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/api/auth/login", {
        email: form.email.trim(),
        password: form.password,
      });

      const token =
        response.data?.token ||
        response.data?.accessToken ||
        response.data?.jwt;

      if (!token) {
        throw new Error(
          "Login succeeded but no authentication token was returned."
        );
      }

      localStorage.setItem(
        "voyagecraft_token",
        token
      );

      try {
        const meResponse = await api.get(
          "/api/auth/me"
        );

        localStorage.setItem(
          "voyagecraft_user",
          JSON.stringify(meResponse.data)
        );
      } catch {
        // Token remains valid even if /me fails.
      }

      navigate(from, {
        replace: true,
      });

    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to sign in. Please check your email and password.";

      setError(message);

    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Loading text="Signing you in..." />
    );
  }

  return (
    <main className="auth-page">

      {/* =================================================
          LEFT IMAGE
      ================================================= */}

      <section className="auth-visual">

        <img
          src="https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1600&q=90"
          alt="Mountain landscape"
        />

        <div className="auth-visual-overlay" />

        <div className="auth-visual-content">

          <div className="auth-mini-label">
            VOYAGECRAFT
          </div>

          <h1>
            Every journey
            <br />
            begins with
            <br />
            <i>a choice.</i>
          </h1>

          <p>
            Sign in and continue exploring
            destinations, experiences and journeys
            waiting for you.
          </p>

        </div>

      </section>


      {/* =================================================
          LOGIN FORM
      ================================================= */}

      <section className="auth-form-side">

        <div className="auth-form-container">

          <Link
            to="/"
            className="auth-brand"
          >
            <span>V</span>
            VoyageCraft
          </Link>


          <div className="auth-heading">

            <div className="section-label">
              WELCOME BACK
            </div>

            <h2>
              Continue your
              <br />
              <i>journey.</i>
            </h2>

            <p>
              Sign in to manage your reservations
              and discover your next destination.
            </p>

          </div>


          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}


          <form
            className="auth-form"
            onSubmit={handleSubmit}
          >

            <div className="form-field">

              <label htmlFor="login-email">
                EMAIL ADDRESS
              </label>

              <input
                id="login-email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />

            </div>


            <div className="form-field">

              <label htmlFor="login-password">
                PASSWORD
              </label>

              <input
                id="login-password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />

            </div>


            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              <span className="auth-submit-text">
                Sign in
              </span>

              <span>
                ↗
              </span>
            </button>

          </form>


          <div className="auth-switch">

            <span>
              Don't have an account?
            </span>

            <Link to="/register">
              Create one
            </Link>

          </div>


          <div className="auth-security">

            <span>◆</span>

            SECURED WITH VOYAGECRAFT AUTHENTICATION

          </div>

        </div>

      </section>

    </main>
  );
}

export default Login;