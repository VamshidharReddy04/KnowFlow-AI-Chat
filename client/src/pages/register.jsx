// Registration Page
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { registerUser } from "../services/api.js";
import { isAuthenticated } from "../services/auth.js";
import {
  UserIcon,
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  LogoMark,
  FlowVisual,
} from "../components/AuthParts.jsx";
import "./login.css"; // shared layout + form styles
import "./register.css"; // register-only extras

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_NAME = 2;
const MAX_NAME = 50;
const MIN_PASSWORD = 6; // change to 8 if your backend requires it
const REDIRECT_DELAY = 1800;

// Validation of Name, Email, Password
function validate({ name, email, password }) {
  const errors = {};
  if (name.trim().length < MIN_NAME) {
    errors.name = `Name must be at least ${MIN_NAME} characters.`;
  }
  if (!email.trim()) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = "Enter a valid email, like you@example.com.";
  }
  if (password.length < MIN_PASSWORD) {
    errors.password = `Password must be at least ${MIN_PASSWORD} characters.`;
  }
  return errors;
}

//Password is  0 (empty) to 4 (strong)
function getStrength(password) {
  if (!password) return { level: 0, label: "" };
  let score = 0;
  if (password.length >= MIN_PASSWORD) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  const level = Math.max(1, score);
  return { level, label: ["", "Weak", "Fair", "Good", "Strong"][level] };
}

function Register() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const redirectTimer = useRef(null);
  const navigate = useNavigate();

  // Stop the pending redirect if the user leaves this page first
  useEffect(() => {
    return () => clearTimeout(redirectTimer.current);
  }, []);

  // Already logged in? No need to register again.
  if (isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  const strength = getStrength(formData.password);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => ({ ...previous, [name]: "" }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading || success) return;

    const errors = validate(formData);
    setFieldErrors(errors);
    if (errors.name) return nameRef.current?.focus();
    if (errors.email) return emailRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    setLoading(true);
    setError("");

    try {
      await registerUser({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });
      setSuccess("Account created. Taking you to login...");
      redirectTimer.current = setTimeout(
        () => navigate("/login", { replace: true }),
        REDIRECT_DELAY,
      );
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Can't reach the server. Check your connection and try again."
          : err?.message || "Registration failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="register-page">
      {/*  Left: brand + animated flow  */}
      <aside className="register-brand">
        <div className="register-brand-top">
          <LogoMark />
          <span className="register-brand-name">KnowFlow</span>
        </div>

        <div className="register-brand-body">
          <h2 className="register-brand-title">
            Turn any question into a learning path.
          </h2>
          <p className="register-brand-text">
            Create an account to save your chats, notes and progress.
          </p>
          <FlowVisual />
        </div>
      </aside>

      {/*  Right: form  */}
      <section className="register-panel">
        <div className="register-card">
          <div className="register-mobile-brand">
            <LogoMark />
            <span className="register-brand-name">KnowFlow</span>
          </div>

          <header className="register-head">
            <h1>Create your account</h1>
            <p>Register to start your AI learning journey.</p>
          </header>

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            {/* Name */}
            <div className="register-field">
              <label htmlFor="name">Name</label>
              <div className="register-input">
                <span className="register-input-icon">
                  <UserIcon />
                </span>
                <input
                  ref={nameRef}
                  type="text"
                  id="name"
                  name="name"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  maxLength={MAX_NAME}
                  value={formData.name}
                  onChange={handleChange}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "name-error" : undefined}
                />
              </div>
              {fieldErrors.name && (
                <p className="register-field-error" id="name-error">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            {/* Email */}
            <div className="register-field">
              <label htmlFor="email">Email</label>
              <div className="register-input">
                <span className="register-input-icon">
                  <MailIcon />
                </span>
                <input
                  ref={emailRef}
                  type="email"
                  id="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? "email-error" : undefined
                  }
                />
              </div>
              {fieldErrors.email && (
                <p className="register-field-error" id="email-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="register-field">
              <label htmlFor="password">Password</label>
              <div className="register-input">
                <span className="register-input-icon">
                  <LockIcon />
                </span>
                <input
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  placeholder={`At least ${MIN_PASSWORD} characters`}
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? "password-error"
                      : "password-strength"
                  }
                />
                <button
                  type="button"
                  className="register-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>

              {fieldErrors.password && (
                <p className="register-field-error" id="password-error">
                  {fieldErrors.password}
                </p>
              )}

              {formData.password && (
                <div
                  className="register-strength"
                  id="password-strength"
                  data-level={strength.level}
                >
                  <div className="register-strength-bars" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="register-strength-label">
                    Password strength: {strength.label}
                  </span>
                </div>
              )}
            </div>

            {error && (
              <p className="register-error" role="alert">
                {error}
              </p>
            )}
            {success && (
              <p className="register-success" role="status">
                {success}
              </p>
            )}

            <button
              type="submit"
              className="register-submit"
              disabled={loading || Boolean(success)}
            >
              {loading ? (
                <>
                  <span className="register-spinner" aria-hidden="true" />
                  Creating account
                </>
              ) : success ? (
                "Account created"
              ) : (
                "Create account"
              )}
            </button>
          </form>

          <p className="register-footer">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Register;
