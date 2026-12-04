import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Mail,
  X,
  ChevronDown,
  Clock,
  Building2,
} from "lucide-react";

import { getUserOrganizations } from "../../organization/organizationService";

import {
  getOrganizationMembers,
  inviteOrganizationMember,
  updateMemberRole,
  updateMemberStatus,
} from "../teamMembersService";

import "./team-members.css";

const ORGANIZATION_STORAGE_KEY = "retailflow_selected_organization_id";

const ROLE_LABELS = {
  owner: "Owner",
  manager: "Manager",
  sales_staff: "Sales Staff",
};

function formatLabel(value = "") {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U"
  );
}

export default function TeamMembersPage() {
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");

  const [members, setMembers] = useState([]);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [isLoading, setIsLoading] = useState(true);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("sales_staff");

  const [refreshKey, setRefreshKey] = useState(0);
  const [updatingMemberId, setUpdatingMemberId] = useState("");

  const selectedOrganization = organizations.find(
    (item) => item.organization.id === selectedOrganizationId,
  );

  const userRole = selectedOrganization?.role || "";

  const isOwner = userRole === "owner";
  const isManager = userRole === "manager";
  const canInvite = isOwner || isManager;

  const loadMembers = useCallback(async () => {
    if (!selectedOrganizationId) {
      setMembers([]);
      return;
    }

    try {
      setIsMembersLoading(true);
      setError("");

      const response = await getOrganizationMembers(selectedOrganizationId);

      setMembers(response?.data?.members || []);
    } catch (err) {
      setMembers([]);
      setError(err.message || "Unable to load team members.");
    } finally {
      setIsMembersLoading(false);
    }
  }, [selectedOrganizationId]);

  useEffect(() => {
    let isMounted = true;

    async function loadOrganizations() {
      try {
        const response = await getUserOrganizations();
        const availableOrganizations = response?.data?.organizations || [];

        if (!isMounted) return;

        setOrganizations(availableOrganizations);

        if (availableOrganizations.length === 0) {
          setSelectedOrganizationId("");
          localStorage.removeItem(ORGANIZATION_STORAGE_KEY);
          return;
        }

        const savedId = localStorage.getItem(ORGANIZATION_STORAGE_KEY);

        const savedExists = availableOrganizations.some(
          (item) => item.organization.id === savedId,
        );

        const organizationId = savedExists
          ? savedId
          : availableOrganizations[0].organization.id;

        setSelectedOrganizationId(organizationId);

        localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
      } catch (err) {
        if (isMounted) {
          setError(err.message || "Unable to load organizations.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadOrganizations();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, refreshKey]);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return members.filter((member) => {
      const name = member.user?.name || "";
      const email = member.user?.email || "";

      const matchesSearch =
        !query ||
        name.toLowerCase().includes(query) ||
        email.toLowerCase().includes(query);

      const matchesRole = roleFilter === "all" || member.role === roleFilter;

      const matchesStatus =
        statusFilter === "all" || member.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [members, search, roleFilter, statusFilter]);

  const activeCount = members.filter(
    (member) => member.status === "active",
  ).length;

  const suspendedCount = members.filter(
    (member) => member.status === "suspended",
  ).length;

  const ownerCount = members.filter((member) => member.role === "owner").length;

  function handleOrganizationChange(event) {
    const organizationId = event.target.value;

    setSelectedOrganizationId(organizationId);
    setMembers([]);
    setError("");
    setSuccess("");

    localStorage.setItem(ORGANIZATION_STORAGE_KEY, organizationId);
  }

  async function handleInvite(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const email = inviteEmail.trim().toLowerCase();

    if (!email) {
      setError("Please enter an email address.");
      return;
    }

    if (isManager && inviteRole !== "sales_staff") {
      setError("Managers can only invite Sales Staff.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await inviteOrganizationMember(selectedOrganizationId, {
        email,
        role: inviteRole,
      });

      const invitation = response?.data?.invitation;

      setSuccess(
        invitation
          ? `Invitation sent to ${invitation.email}.`
          : "Invitation sent successfully.",
      );

      setInviteEmail("");
      setInviteRole("sales_staff");
      setShowInviteForm(false);
    } catch (err) {
      setError(err.message || "Unable to send invitation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRoleChange(member, newRole) {
    if (!isOwner || !newRole || newRole === member.role) {
      return;
    }

    if (
      !window.confirm(
        `Change ${member.user?.name || "this member"}'s role to ${ROLE_LABELS[newRole]}?`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setUpdatingMemberId(member.membershipId);

    try {
      await updateMemberRole(
        selectedOrganizationId,
        member.membershipId,
        newRole,
      );

      setSuccess("Member role updated successfully.");
      await loadMembers();
    } catch (err) {
      setError(err.message || "Unable to update member role.");
    } finally {
      setUpdatingMemberId("");
    }
  }

  async function handleStatusChange(member) {
    const nextStatus = member.status === "active" ? "suspended" : "active";

    if (member.user?.id === selectedOrganization?.userId) {
      setError("You cannot change your own membership status.");
      return;
    }

    if (isManager && member.role !== "sales_staff") {
      setError("Managers can only manage Sales Staff members.");
      return;
    }

    if (!isOwner && !isManager) {
      return;
    }

    const action = nextStatus === "suspended" ? "suspend" : "activate";

    if (
      !window.confirm(
        `${action === "suspend" ? "Suspend" : "Activate"} ${member.user?.name || "this member"}?`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setUpdatingMemberId(member.membershipId);

    try {
      await updateMemberStatus(
        selectedOrganizationId,
        member.membershipId,
        nextStatus,
      );

      setSuccess(
        nextStatus === "suspended"
          ? "Member suspended successfully."
          : "Member activated successfully.",
      );

      await loadMembers();
    } catch (err) {
      setError(err.message || "Unable to update member status.");
    } finally {
      setUpdatingMemberId("");
    }
  }

  if (isLoading) {
    return (
      <main className="team-page">
        <div className="team-loading">
          <RefreshCw className="team-spin" size={24} />
          <p>Loading team workspace...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="team-page">
      <header className="team-header">
        <div>
          <p className="team-eyebrow">WORKSPACE MANAGEMENT</p>
          <h1>Team Members</h1>
          <p className="team-subtitle">
            Manage your organization members, roles and access.
          </p>

          {selectedOrganization && (
            <div className="team-context">
              <Building2 size={15} />
              <span>{selectedOrganization.organization.name}</span>
              <span className="team-context-divider">•</span>
              <span>Your role: {formatLabel(userRole)}</span>
            </div>
          )}
        </div>

        {canInvite && selectedOrganizationId && (
          <button
            type="button"
            className="team-primary-button"
            onClick={() => {
              setShowInviteForm((previous) => !previous);
              setError("");
              setSuccess("");
            }}
          >
            {showInviteForm ? <X size={17} /> : <UserPlus size={17} />}
            {showInviteForm ? "Close" : "Invite Member"}
          </button>
        )}
      </header>

      {organizations.length > 1 && (
        <section className="team-organization">
          <label htmlFor="team-organization">Select organization</label>

          <select
            id="team-organization"
            value={selectedOrganizationId}
            onChange={handleOrganizationChange}
          >
            {organizations.map((item) => (
              <option key={item.organization.id} value={item.organization.id}>
                {item.organization.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {organizations.length === 0 && (
        <div className="team-alert error">
          No active organization is available for your account.
        </div>
      )}

      {error && (
        <div className="team-alert error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="team-alert success" role="status">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {showInviteForm && canInvite && (
        <section className="team-invite-card">
          <div className="team-section-heading">
            <div className="team-heading-icon">
              <Mail size={19} />
            </div>
            <div>
              <h2>Invite a team member</h2>
              <p>Send an organization invitation to their email address.</p>
            </div>
          </div>

          <form className="team-invite-form" onSubmit={handleInvite}>
            <div className="team-field">
              <label htmlFor="invite-email">Email address</label>
              <input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="name@example.com"
                maxLength={254}
                required
              />
            </div>

            <div className="team-field">
              <label htmlFor="invite-role">Member role</label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value)}
              >
                {isOwner && <option value="manager">Manager</option>}
                <option value="sales_staff">Sales Staff</option>
              </select>
            </div>

            <button
              type="submit"
              className="team-primary-button"
              disabled={isSubmitting}
            >
              <Mail size={16} />
              {isSubmitting ? "Sending..." : "Send Invitation"}
            </button>
          </form>

          <p className="team-invite-note">
            <Clock size={14} />
            Invitations expire after 7 days.
          </p>
        </section>
      )}

      {selectedOrganizationId && (
        <>
          <section className="team-stats">
            <article className="team-stat-card">
              <div className="team-stat-icon blue">
                <Users size={21} />
              </div>
              <div>
                <span>Total Members</span>
                <strong>{members.length}</strong>
              </div>
            </article>

            <article className="team-stat-card">
              <div className="team-stat-icon green">
                <UserCheck size={21} />
              </div>
              <div>
                <span>Active Members</span>
                <strong>{activeCount}</strong>
              </div>
            </article>

            <article className="team-stat-card">
              <div className="team-stat-icon violet">
                <ShieldCheck size={21} />
              </div>
              <div>
                <span>Owners</span>
                <strong>{ownerCount}</strong>
              </div>
            </article>

            <article className="team-stat-card">
              <div className="team-stat-icon orange">
                <UserX size={21} />
              </div>
              <div>
                <span>Suspended</span>
                <strong>{suspendedCount}</strong>
              </div>
            </article>
          </section>

          <section className="team-list-card">
            <div className="team-list-toolbar">
              <div>
                <h2>Organization Members</h2>
                <p>
                  {filteredMembers.length} of {members.length} members
                </p>
              </div>

              <div className="team-filters">
                <label className="team-search">
                  <Search size={17} />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search name or email"
                    aria-label="Search team members"
                  />
                </label>

                <select
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                  aria-label="Filter by role"
                >
                  <option value="all">All Roles</option>
                  <option value="owner">Owner</option>
                  <option value="manager">Manager</option>
                  <option value="sales_staff">Sales Staff</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  aria-label="Filter by status"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>

                <button
                  type="button"
                  className="team-refresh-button"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  disabled={isMembersLoading}
                  title="Refresh members"
                  aria-label="Refresh members"
                >
                  <RefreshCw
                    size={17}
                    className={isMembersLoading ? "team-spin" : ""}
                  />
                </button>
              </div>
            </div>

            {isMembersLoading ? (
              <div className="team-empty-state">
                <RefreshCw className="team-spin" size={23} />
                <p>Loading organization members...</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="team-empty-state">
                <Users size={31} />
                <h3>
                  {members.length === 0
                    ? "No team members found"
                    : "No matching members"}
                </h3>
                <p>
                  {members.length === 0
                    ? "Organization members will appear here."
                    : "Try changing your search or filters."}
                </p>
              </div>
            ) : (
              <div className="team-table-wrapper">
                <table className="team-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th>Account</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMembers.map((member) => {
                      const isSelf =
                        member.user?.id === selectedOrganization?.userId;

                      const canManageStatus =
                        (isOwner && !isSelf) ||
                        (isManager && !isSelf && member.role === "sales_staff");

                      const isUpdating =
                        updatingMemberId === member.membershipId;

                      return (
                        <tr key={member.membershipId}>
                          <td>
                            <div className="team-member-cell">
                              <div className="team-avatar">
                                {getInitials(member.user?.name)}
                              </div>
                              <div className="team-member-info">
                                <strong>
                                  {member.user?.name || "Unknown User"}
                                  {isSelf && (
                                    <span className="team-you-badge">You</span>
                                  )}
                                </strong>
                                <span>{member.user?.email || "—"}</span>
                              </div>
                            </div>
                          </td>

                          <td>
                            {isOwner && !isSelf ? (
                              <label className="team-role-control">
                                <select
                                  value={member.role}
                                  disabled={isUpdating}
                                  onChange={(event) =>
                                    handleRoleChange(member, event.target.value)
                                  }
                                  aria-label={`Change role for ${member.user?.name}`}
                                >
                                  <option value="owner">Owner</option>
                                  <option value="manager">Manager</option>
                                  <option value="sales_staff">
                                    Sales Staff
                                  </option>
                                </select>
                                <ChevronDown size={13} />
                              </label>
                            ) : (
                              <span
                                className={`team-role-badge team-role-${member.role}`}
                              >
                                {ROLE_LABELS[member.role] ||
                                  formatLabel(member.role)}
                              </span>
                            )}
                          </td>

                          <td>
                            <span
                              className={`team-status-badge team-status-${member.status}`}
                            >
                              <span />
                              {formatLabel(member.status)}
                            </span>
                          </td>

                          <td className="team-date-cell">
                            {formatDate(member.joinedAt)}
                          </td>

                          <td>
                            <span
                              className={`team-account-badge ${
                                member.user?.status === "active"
                                  ? "active"
                                  : "inactive"
                              }`}
                            >
                              {formatLabel(member.user?.status || "unknown")}
                            </span>
                          </td>

                          <td>
                            {canManageStatus ? (
                              <button
                                type="button"
                                className={`team-action-button ${
                                  member.status === "active"
                                    ? "suspend"
                                    : "activate"
                                }`}
                                onClick={() => handleStatusChange(member)}
                                disabled={isUpdating}
                              >
                                {member.status === "active"
                                  ? "Suspend"
                                  : "Activate"}
                              </button>
                            ) : (
                              <span className="team-no-action">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="team-permission-note">
            <ShieldCheck size={15} />
            Role and membership changes are verified by the server.
          </p>
        </>
      )}
    </main>
  );
}
