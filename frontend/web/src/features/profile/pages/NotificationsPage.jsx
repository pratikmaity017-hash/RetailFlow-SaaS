import { Link } from "react-router-dom";
import "./account-pages.css";

export default function NotificationsPage() {
  return (
    <main className="account-page">
      <div className="account-page-heading">
        <div>
          <span className="account-eyebrow">UPDATES</span>
          <h1>Notifications</h1>
          <p>Stay informed about your workspace activity.</p>
        </div>
      </div>

      <section className="notifications-empty-card">
        <div className="notifications-empty-icon">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
        </div>

        <h2>No notifications yet</h2>
        <p>
          When there are updates about your account or workspace, they will
          appear here.
        </p>

        <Link to="/dashboard" className="notifications-back-link">
          Back to Dashboard
          <span aria-hidden="true">→</span>
        </Link>
      </section>
    </main>
  );
}
