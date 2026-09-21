import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import Loading from "../components/Loading";

function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
  });

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.firstName.trim() ||
      !form.lastName.trim() ||
      !form.email.trim() ||
      !form.password
    ) {
      setError(
        "Please complete all required fields."
      );

      return;
    }

    if (
      form.password !== confirmPassword
    ) {
      setError(
        "Passwords do not match."
      );

      return;
    }

    if (form.password.length < 6) {
      setError(
        "Password must contain at least 6 characters."
      );

      return;
    }

    try {
      setLoading(true);

      await api.post(
        "/api/auth/register",
        {
          firstName:
            form.firstName.trim(),

          lastName:
            form.lastName.trim(),

          email:
            form.email.trim(),

          phone:
            form.phone.trim(),

          password:
            form.password,
        }
      );

      setSuccess(
        "Account created successfully. Redirecting to login..."
      );

      setTimeout(() => {
        navigate("/login");
      }, 1200);

    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to create your account. Please try again.";

      setError(message);

    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Loading
        text="Creating your VoyageCraft account..."
      />
    );
  }

  return (
    <main className="auth-page">

      {/* =================================================
          LEFT IMAGE
      ================================================= */}

      <section className="auth-visual">

        <img
          src="https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1600&q=90"
          alt="Mountain travel destination"
        />

        <div className="auth-visual-overlay" />

        <div className="auth-visual-content">

          <div className="auth-mini-label">
            BEGIN YOUR VOYAGE
          </div>

          <h1>
            Your next
            <br />
            story is
            <br />
            <i>waiting.</i>
          </h1>

          <p>
            Create your VoyageCraft account
            and start building memorable
            journeys.
          </p>

        </div>

      </section>


      {/* =================================================
          REGISTER FORM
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
              CREATE YOUR ACCOUNT
            </div>

            <h2>
              Start your
              <br />
              <i>voyage.</i>
            </h2>

            <p>
              Join VoyageCraft and keep your
              travel reservations connected.
            </p>

          </div>


          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}


          {success && (
            <div className="auth-success">
              {success}
            </div>
          )}


          <form
            className="auth-form"
            onSubmit={handleSubmit}
          >

            {/* FIRST + LAST NAME */}

            <div className="form-row">

              <div className="form-field">

                <label htmlFor="register-firstName">
                  FIRST NAME
                </label>

                <input
                  id="register-firstName"
                  name="firstName"
                  type="text"
                  value={form.firstName}
                  onChange={handleChange}
                  placeholder="Shanmukha"
                  autoComplete="given-name"
                  required
                />

              </div>


              <div className="form-field">

                <label htmlFor="register-lastName">
                  LAST NAME
                </label>

                <input
                  id="register-lastName"
                  name="lastName"
                  type="text"
                  value={form.lastName}
                  onChange={handleChange}
                  placeholder="Krishna"
                  autoComplete="family-name"
                  required
                />

              </div>

            </div>


            {/* EMAIL */}

            <div className="form-field">

              <label htmlFor="register-email">
                EMAIL ADDRESS
              </label>

              <input
                id="register-email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />

            </div>


            {/* PHONE */}

            <div className="form-field">

              <label htmlFor="register-phone">

                <span className="label-main">
                  PHONE NUMBER
                </span>

                <span>
                  OPTIONAL
                </span>

              </label>

              <input
                id="register-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91 XXXXX XXXXX"
                autoComplete="tel"
              />

            </div>


            {/* PASSWORD + CONFIRM */}

            <div className="form-row">

              <div className="form-field">

                <label htmlFor="register-password">
                  PASSWORD
                </label>

                <input
                  id="register-password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  required
                />

              </div>


              <div className="form-field">

                <label htmlFor="register-confirm">
                  CONFIRM
                </label>

                <input
                  id="register-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(
                      event.target.value
                    );

                    setError("");
                  }}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  required
                />

              </div>

            </div>


            {/* SUBMIT */}

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >

              <span>
                Create account
              </span>

              <span>
                ↗
              </span>

            </button>

          </form>


          <div className="auth-switch">

            <span>
              Already have an account?
            </span>

            <Link to="/login">
              Sign in
            </Link>

          </div>


          <div className="auth-security">

            <span>◆</span>

            YOUR DATA IS HANDLED THROUGH SECURE AUTHENTICATION

          </div>

        </div>

      </section>

    </main>
  );
}

export default Register;