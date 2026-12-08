// Login Page
import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { loginUser } from "../services/api.js";
import { isAuthenticated, saveSession } from "../services/auth.js";
import {
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  LogoMark,
  FlowVisual,
} from "../components/AuthParts.jsx";
import "./login.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Validation the Email and Password
function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = "Enter a valid email, like you@example.com.";
  }
  if (!password) {
    errors.password = "Enter your password.";
  }
  return errors;
}

function getFriendlyError(err) {
  if (err instanceof TypeError) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return err?.message || "Login failed. Please try again.";
}

function Login() {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // The page they were trying to open, or home
  const redirectTo = location.state?.from?.pathname || "/";

  // Already logged in? Skip the login screen.
  if (isAuthenticated()) {
    return <Navigate to={redirectTo} replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => ({ ...previous, [name]: "" }));
    setError("");
  }

  function handlePasswordKey(event) {
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;

    const errors = validate(formData);
    setFieldErrors(errors);
    if (errors.email) {
      emailRef.current?.focus();
      return;
    }
    if (errors.password) {
      passwordRef.current?.focus();
      return;
    }

    setLoading(true);
    setError("");

    try {
      const data = await loginUser({
        email: formData.email.trim(),
        password: formData.password,
      });
      saveSession(data);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      {/* Left: brand + animated flow */}
      <aside className="login-brand">
        <div className="login-brand-top">
          <LogoMark />
          <span className="login-brand-name">KnowFlow</span>
        </div>

        <div className="login-brand-body">
          <h2 className="login-brand-title">
            Pick up where your last question left off.
          </h2>
          <p className="login-brand-text">
            Your conversations and learning paths are saved and ready.
          </p>
          <FlowVisual />
        </div>
      </aside>

      {/* Right: form  */}
      <section className="login-panel">
        <div className="login-card">
          <div className="login-mobile-brand">
            <LogoMark />
            <span className="login-brand-name">KnowFlow</span>
          </div>

          <header className="login-head">
            <h1>Welcome back</h1>
            <p>Log in to continue your AI learning journey.</p>
          </header>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="login-field">
              <label htmlFor="email">Email</label>
              <div className="login-input">
                <span className="login-input-icon">
                  <MailIcon />
                </span>
                <input
                  ref={emailRef}
                  type="email"
                  id="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoFocus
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
                <p className="login-field-error" id="email-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-input">
                <span className="login-input-icon">
                  <LockIcon />
                </span>
                <input
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  onBlur={() => setCapsLock(false)}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? "password-error" : undefined
                  }
                />
                <button
                  type="button"
                  className="login-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="login-field-error" id="password-error">
                  {fieldErrors.password}
                </p>
              )}
              {capsLock && !fieldErrors.password && (
                <p className="login-hint">Caps Lock is on.</p>
              )}
            </div>

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            {/* Submittion Button */}
            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="login-spinner" aria-hidden="true" />
                  Logging in
                </>
              ) : (
                "Log in"
              )}
            </button>
          </form>

          <p className="login-footer">
            New to KnowFlow? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Login;
