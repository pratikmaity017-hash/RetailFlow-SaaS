import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

import { useAuth } from "../useAuth";
import {
  loginUser,
  requestPasswordReset,
  verifyPasswordReset,
  completePasswordReset,
} from "../authService";
import { saveTokens } from "../../../services/api/tokenStorage";
import GoogleSignInButton from "../components/GoogleSignInButton";

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: location.state?.email || "",
    password: "",
  });

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [resetStep, setResetStep] = useState("login");
  const [resetEmail, setResetEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [resendRemaining, setResendRemaining] = useState(0);

  useEffect(() => {
    if (resetStep !== "verify") return;

    const storageKey = `retailflow_password_reset_resend_${resetEmail}`;

    function updateCountdown() {
      const expiry = Number(sessionStorage.getItem(storageKey) || 0);
      const remaining = Math.max(0, Math.ceil((expiry - Date.now()) / 1000));

      setResendRemaining(remaining);
    }

    updateCountdown();

    const interval = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(interval);
  }, [resetStep, resetEmail]);

  const successMessage = location.state?.message;

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function clearMessages() {
    setError("");
    setNotice("");
  }

  function openForgotPassword() {
    clearMessages();
    setResetEmail(formData.email.trim().toLowerCase());
    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmPassword("");
    setResetStep("request");
  }

  function returnToLogin(message = "") {
    setResetStep("login");
    setFormData((previous) => ({
      ...previous,
      password: "",
    }));
    setResetToken("");
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setNotice(message);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const email = formData.email.trim().toLowerCase();

    if (!email || !formData.password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await loginUser({
        email,
        password: formData.password,
      });

      const { user, tokens } = response.data;

      saveTokens(tokens);
      login(user);

      const invitationToken = new URLSearchParams(location.search).get(
        "invitationToken",
      );

      if (invitationToken) {
        localStorage.setItem(
          "retailflow_pending_invitation_token",
          invitationToken,
        );

        navigate(
          `/accept-invitation?token=${encodeURIComponent(invitationToken)}`,
          { replace: true },
        );

        return;
      }

      navigate("/dashboard", {
        replace: true,
        state: {
          message: "Login successful! Welcome to RetailFlow.",
        },
      });
    } catch (err) {
      setError(err.message || "Unable to login. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRequestOtp(event) {
    event.preventDefault();
    clearMessages();

    const email = resetEmail.trim().toLowerCase();

    if (!email) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setIsSubmitting(true);

      await requestPasswordReset(email);

      sessionStorage.setItem(
        `retailflow_password_reset_resend_${email}`,
        String(Date.now() + 60000),
      );

      setResetEmail(email);
      setResetStep("verify");
      setNotice(
        "If an eligible account exists for this email, a verification code has been sent.",
      );
    } catch (err) {
      setError(
        err.message || "Unable to process your request. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    clearMessages();

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter the valid 6-digit verification code.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await verifyPasswordReset(
        resetEmail.trim().toLowerCase(),
        otp,
      );

      const token = response?.data?.resetToken || response?.resetToken;

      if (!token) {
        throw new Error(
          "Verification could not be completed. Please request a new code.",
        );
      }

      setResetToken(token);
      setResetStep("reset");
      setNotice("Your email has been verified. Set your new password.");
    } catch (err) {
      setError(err.message || "Invalid or expired verification code.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCompleteReset(event) {
    event.preventDefault();
    clearMessages();

    if (!newPassword || !confirmPassword) {
      setError("Please enter and confirm your new password.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setError("Your password must not exceed 72 UTF-8 bytes.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (!resetToken) {
      setError("Your reset session is invalid. Please request a new code.");
      return;
    }

    try {
      setIsSubmitting(true);

      await completePasswordReset(resetToken, newPassword);

      setResetToken("");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setResetStep("success");
      setNotice("");
    } catch (err) {
      setError(err.message || "Unable to reset password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendOtp() {
    clearMessages();

    try {
      setIsSubmitting(true);

      await requestPasswordReset(resetEmail.trim().toLowerCase());

      sessionStorage.setItem(
        `retailflow_password_reset_resend_${resetEmail}`,
        String(Date.now() + 60000),
      );

      setOtp("");
      setNotice(
        "If an eligible account exists for this email, a new verification code has been requested.",
      );
    } catch (err) {
      setError(err.message || "Unable to resend the code. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const isLogin = resetStep === "login";

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <aside className="auth-showcase">
          <Link to="/login" className="auth-brand">
            <span className="auth-brand-icon">R</span>
            <span>RetailFlow</span>
          </Link>

          <div className="auth-showcase-content">
            <span className="auth-eyebrow">RETAIL MANAGEMENT PLATFORM</span>

            <h1>
              Run your retail business.
              <span> All in one place.</span>
            </h1>

            <p>
              Simplify your operations, manage your products, and keep your
              business moving forward with RetailFlow.
            </p>

            <div className="auth-showcase-features">
              <div>
                <span className="auth-feature-icon">✓</span>
                <span>Centralized business management</span>
              </div>

              <div>
                <span className="auth-feature-icon">✓</span>
                <span>Organized inventory and products</span>
              </div>

              <div>
                <span className="auth-feature-icon">✓</span>
                <span>Built for growing retail businesses</span>
              </div>
            </div>
          </div>

          <p className="auth-showcase-footer">
            © {new Date().getFullYear()} RetailFlow. All rights reserved.
          </p>
        </aside>

        <div className="auth-main">
          <section className="auth-card">
            <div className="auth-mobile-brand">
              <span className="auth-brand-icon">R</span>
              <span>RetailFlow</span>
            </div>

            {isLogin && (
              <>
                <div className="auth-heading">
                  <span className="auth-form-eyebrow">WELCOME BACK</span>
                  <h2>Sign in to your account</h2>
                  <p>Enter your credentials to access your workspace.</p>
                </div>

                {successMessage && (
                  <div className="auth-success" role="status">
                    {successMessage}
                  </div>
                )}

                {notice && (
                  <div className="auth-success" role="status">
                    {notice}
                  </div>
                )}

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="auth-field">
                    <label htmlFor="email">Email address</label>

                    <input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="you@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="password">Password</label>

                      <button
                        type="button"
                        className="auth-link-button"
                        onClick={openForgotPassword}
                      >
                        Forgot password?
                      </button>
                    </div>

                    <div className="auth-password-wrapper">
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={formData.password}
                        onChange={handleChange}
                        autoComplete="current-password"
                        required
                      />

                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Signing in..." : "Sign in"}
                    {!isSubmitting && <span aria-hidden="true">→</span>}
                  </button>
                </form>

                <GoogleSignInButton text="signin_with" />

                <p className="auth-footer">
                  Don't have an account?{" "}
                  <Link
                    to={
                      new URLSearchParams(location.search).get(
                        "invitationToken",
                      )
                        ? `/register?invitationToken=${encodeURIComponent(
                            new URLSearchParams(location.search).get(
                              "invitationToken",
                            ),
                          )}`
                        : "/register"
                    }
                  >
                    Create an account
                  </Link>
                </p>
              </>
            )}

            {resetStep === "request" && (
              <>
                <div className="auth-heading">
                  <span className="auth-form-eyebrow">ACCOUNT RECOVERY</span>
                  <h2>Forgot your password?</h2>
                  <p>
                    Enter your registered email address. We'll send a
                    verification code if your account is eligible.
                  </p>
                </div>

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleRequestOtp}>
                  <div className="auth-field">
                    <label htmlFor="reset-email">Email address</label>
                    <input
                      id="reset-email"
                      type="email"
                      placeholder="you@example.com"
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>

                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? "Sending code..."
                      : "Send verification code"}
                    {!isSubmitting && <span aria-hidden="true">→</span>}
                  </button>
                </form>

                <p className="auth-footer">
                  Remember your password?{" "}
                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={() => returnToLogin()}
                  >
                    Back to sign in
                  </button>
                </p>
              </>
            )}

            {resetStep === "verify" && (
              <>
                <div className="auth-heading">
                  <span className="auth-form-eyebrow">EMAIL VERIFICATION</span>
                  <h2>Check your inbox</h2>
                  <p>
                    Enter the 6-digit verification code sent to{" "}
                    <strong>{resetEmail}</strong>.
                  </p>
                </div>

                {notice && (
                  <div className="auth-success" role="status">
                    {notice}
                  </div>
                )}

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleVerifyOtp}>
                  <div className="auth-field">
                    <label htmlFor="reset-otp">Verification code</label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter 6-digit code"
                      maxLength={6}
                      value={otp}
                      onChange={(event) =>
                        setOtp(
                          event.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      required
                    />
                  </div>

                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Verifying..." : "Verify code"}
                    {!isSubmitting && <span aria-hidden="true">→</span>}
                  </button>
                </form>

                <div className="auth-reset-actions">
                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={handleResendOtp}
                    disabled={isSubmitting || resendRemaining > 0}
                  >
                    {resendRemaining > 0
                      ? `Resend code in ${resendRemaining}s`
                      : "Resend code"}
                  </button>

                  <button
                    type="button"
                    className="auth-link-button"
                    onClick={() => returnToLogin()}
                    disabled={isSubmitting}
                  >
                    Back to sign in
                  </button>
                </div>
              </>
            )}

            {resetStep === "reset" && (
              <>
                <div className="auth-heading">
                  <span className="auth-form-eyebrow">SECURE YOUR ACCOUNT</span>
                  <h2>Create a new password</h2>
                  <p>Choose a strong password that you haven't used before.</p>
                </div>

                {notice && (
                  <div className="auth-success" role="status">
                    {notice}
                  </div>
                )}

                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleCompleteReset}>
                  <div className="auth-field">
                    <label htmlFor="new-password">New password</label>

                    <div className="auth-password-wrapper">
                      <input
                        id="new-password"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Enter new password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        required
                      />

                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowNewPassword((value) => !value)}
                        aria-label={
                          showNewPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showNewPassword ? "Hide" : "Show"}
                      </button>
                    </div>

                    <span className="auth-reset-hint">
                      Minimum 8 characters.
                    </span>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="confirm-password">
                      Confirm new password
                    </label>

                    <div className="auth-password-wrapper">
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        required
                      />

                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() =>
                          setShowConfirmPassword((value) => !value)
                        }
                        aria-label={
                          showConfirmPassword
                            ? "Hide password"
                            : "Show password"
                        }
                      >
                        {showConfirmPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>

                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Updating password..." : "Reset password"}
                    {!isSubmitting && <span aria-hidden="true">→</span>}
                  </button>
                </form>
              </>
            )}

            {resetStep === "success" && (
              <>
                <div className="auth-heading">
                  <span className="auth-form-eyebrow">PASSWORD UPDATED</span>
                  <h2>Password reset successful</h2>
                  <p>
                    Your password has been updated. You can now sign in using
                    your new password.
                  </p>
                </div>

                <div className="auth-success" role="status">
                  Your password was changed successfully.
                </div>

                <button
                  className="auth-submit"
                  type="button"
                  onClick={() =>
                    returnToLogin(
                      "Your password has been reset. Please sign in.",
                    )
                  }
                >
                  Back to sign in
                  <span aria-hidden="true">→</span>
                </button>
              </>
            )}
          </section>

          <p className="auth-mobile-footer">
            Secure access to your RetailFlow workspace.
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
