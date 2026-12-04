import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Users,
} from "lucide-react";

import { useAuth } from "../../auth/useAuth";
import { acceptOrganizationInvitation } from "../organizationInvitationService";

import "./accept-invitation.css";

const PENDING_INVITATION_KEY = "retailflow_pending_invitation_token";
const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

function AcceptInvitationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isLoading, user } = useAuth();

  const token =
    searchParams.get("token") || localStorage.getItem(PENDING_INVITATION_KEY);

  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [organization, setOrganization] = useState(null);

  async function handleAccept() {
    setError("");
    setStatus("submitting");

    try {
      const response = await acceptOrganizationInvitation(token);
      const result = response?.data;

      if (!result?.organization?.id) {
        throw new Error("Invalid invitation acceptance response.");
      }

      localStorage.setItem(ORGANIZATION_STORAGE_KEY, result.organization.id);

      localStorage.removeItem(PENDING_INVITATION_KEY);

      setOrganization(result.organization);
      setStatus("success");
    } catch (err) {
      setError(err.message || "Unable to accept this invitation.");
      setStatus("error");
    }
  }

  if (isLoading) {
    return (
      <main className="invitation-page">
        <div className="invitation-card">
          <div className="invitation-spinner" />
          <p>Checking your RetailFlow session...</p>
        </div>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="invitation-page">
        <section className="invitation-card">
          <div className="invitation-icon error">
            <Mail size={28} />
          </div>
          <h1>Invitation link unavailable</h1>
          <p>
            The invitation token is missing. Please open the original invitation
            email again.
          </p>
          <Link className="invitation-primary" to="/login">
            Sign in to RetailFlow
          </Link>
        </section>
      </main>
    );
  }

  if (!isAuthenticated) {
    const loginUrl = `/login?invitationToken=${encodeURIComponent(token)}`;
    const registerUrl = `/register?invitationToken=${encodeURIComponent(token)}`;

    return (
      <main className="invitation-page">
        <section className="invitation-card">
          <div className="invitation-brand">
            <span>R</span>
            RetailFlow
          </div>

          <div className="invitation-icon">
            <Mail size={28} />
          </div>

          <span className="invitation-eyebrow">ORGANIZATION INVITATION</span>

          <h1>You're invited!</h1>

          <p>
            You have received an invitation to join a RetailFlow organization.
            Sign in to your existing account or create a new account to
            continue.
          </p>

          <div className="invitation-benefits">
            <div>
              <ShieldCheck size={18} />
              Secure organization access
            </div>
            <div>
              <Users size={18} />
              Collaborate with your team
            </div>
            <div>
              <Building2 size={18} />
              Join a RetailFlow workspace
            </div>
          </div>

          <Link className="invitation-primary" to={loginUrl}>
            Sign in to accept
          </Link>

          <Link className="invitation-secondary" to={registerUrl}>
            Create a new account
          </Link>
        </section>
      </main>
    );
  }

  if (status === "success") {
    return (
      <main className="invitation-page">
        <section className="invitation-card">
          <div className="invitation-icon success">
            <CheckCircle2 size={30} />
          </div>

          <span className="invitation-eyebrow">INVITATION ACCEPTED</span>
          <h1>Welcome to the team!</h1>

          <p>
            You successfully joined <strong>{organization?.name}</strong>.
          </p>

          <button
            className="invitation-primary"
            onClick={() => navigate("/dashboard", { replace: true })}
          >
            Open organization workspace
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="invitation-page">
      <section className="invitation-card">
        <div className="invitation-brand">
          <span>R</span>
          RetailFlow
        </div>

        <div className="invitation-icon">
          <Mail size={28} />
        </div>

        <span className="invitation-eyebrow">ORGANIZATION INVITATION</span>

        <h1>Accept your invitation</h1>

        <p>
          Welcome, <strong>{user?.name || "RetailFlow member"}</strong>. Accept
          this invitation to become a member of the organization.
        </p>

        {error && (
          <div className="invitation-error" role="alert">
            {error}
          </div>
        )}

        <button
          className="invitation-primary"
          onClick={handleAccept}
          disabled={status === "submitting"}
        >
          {status === "submitting"
            ? "Accepting invitation..."
            : "Accept Invitation"}
        </button>

        <p className="invitation-security">
          <ShieldCheck size={15} />
          Only the verified invited email address can accept.
        </p>
      </section>
    </main>
  );
}

export default AcceptInvitationPage;
