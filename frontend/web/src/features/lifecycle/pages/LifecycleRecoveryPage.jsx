import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, LoaderCircle, ShieldAlert } from "lucide-react";
import { recoverLifecycleResource } from "../lifecycleService";

export default function LifecycleRecoveryPage({ resourceType = "account" }) {
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const recoveryStarted = useRef(false);

  const isAccount = resourceType === "account";

  useEffect(() => {
    if (recoveryStarted.current) return;
    recoveryStarted.current = true;

    const rawHash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;

    const token = new URLSearchParams(rawHash).get("token");

    if (token) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }

    if (!token) {
      setStatus("error");
      setMessage("Recovery link is invalid or missing its recovery token.");
      return;
    }

    recoverLifecycleResource(token)
      .then((response) => {
        setStatus("success");
        setMessage(
          response?.message ||
            (isAccount
              ? "Your account has been restored."
              : "Your organization has been restored."),
        );
      })
      .catch((error) => {
        setStatus("error");
        setMessage(error.message);
      });
  }, [isAccount]);

  return (
    <main className="auth-page">
      <div className="auth-layout lifecycle-recovery-layout">
        <section className="auth-main">
          <div className="auth-card">
            <div className="auth-heading">
              <h2>
                {isAccount
                  ? "Recover your RetailFlow account"
                  : "Restore your organization"}
              </h2>

              <p>
                {isAccount
                  ? "We're processing your account recovery request."
                  : "We're processing your organization recovery request."}
              </p>
            </div>

            <div className="lifecycle-recovery-status" aria-live="polite">
              {status === "loading" && (
                <>
                  <LoaderCircle className="lifecycle-recovery-icon" />
                  <h2>Processing recovery</h2>
                  <p>
                    Please wait while we securely verify your recovery link.
                  </p>
                </>
              )}

              {status === "success" && (
                <>
                  <CheckCircle2 className="lifecycle-recovery-icon success" />
                  <h2>Recovery successful</h2>
                  <p>{message}</p>
                </>
              )}

              {status === "error" && (
                <>
                  <ShieldAlert className="lifecycle-recovery-icon error" />
                  <h2>Recovery unsuccessful</h2>
                  <p>{message}</p>
                </>
              )}
            </div>

            {status !== "loading" && (
              <Link to="/login" className="auth-submit lifecycle-recovery-link">
                Continue to sign in
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
