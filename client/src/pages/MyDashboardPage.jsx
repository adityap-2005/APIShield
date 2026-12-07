import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Boxes, Check, Folder, Mail, Plus, Settings, ShieldCheck, UserRound, X, Zap } from "lucide-react";
import CreateOrgModal from "../components/CreateOrgModal";
import ListPagination from "../components/ListPagination";
import { useAuth } from "../context/AuthContext";
import { useOrg } from "../context/OrgContext";
import invitationsApi from "../api/invitations";
import { useListPagination } from "../utils/useListPagination";
import "./personal-dashboard.css";

export default function MyDashboardPage() {
  const { user } = useAuth();
  const { organizations, activeOrg, projects, switchOrg, fetchOrganizations } = useOrg();
  const navigate = useNavigate();
  const pendingInvite = useRef(null);
  const request = useRef(0);
  const [pendingInviteId, setPendingInviteId] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [loadingInvites, setLoadingInvites] = useState(true);
  const [inviteError, setInviteError] = useState("");
  const [actionError, setActionError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadPendingInvitations = useCallback(async () => {
    const version = ++request.current;
    setLoadingInvites(true);
    setInviteError("");
    try {
      const response = await invitationsApi.getMyInvitations();
      if (version === request.current) setInvitations(response.data?.data ?? []);
    } catch {
      if (version === request.current) setInviteError("Could not load pending invitations.");
    } finally {
      if (version === request.current) setLoadingInvites(false);
    }
  }, []);

  useEffect(() => {
    loadPendingInvitations();
    return () => { request.current += 1; };
  }, [loadPendingInvitations]);

  const handleEnterOrg = (org) => {
    switchOrg(org);
    navigate(`/org/${org._id}`);
  };

  async function respondToInvitation(invitationId, action) {
    if (pendingInvite.current) return;
    pendingInvite.current = invitationId;
    setPendingInviteId(invitationId);
    setActionError("");
    try {
      await invitationsApi[action](invitationId);
      setInvitations((current) => current.filter((invite) => invite._id !== invitationId));
      await loadPendingInvitations();
      if (action === "accept") await fetchOrganizations();
    } catch (err) {
      setActionError(err.response?.data?.message || `Failed to ${action} invitation.`);
    } finally {
      pendingInvite.current = null;
      setPendingInviteId(null);
    }
  }

  const orgPagination = useListPagination(organizations, user?._id);
  const invitationPagination = useListPagination(invitations, user?._id);
  const openCreateOrganization = () => setShowCreateModal(true);
  const identity = user?.isVerified === true ? "Verified" : user?.isVerified === false ? "Unverified" : "Unavailable";
  const identityTone = user?.isVerified === true ? "verified" : user?.isVerified === false ? "unverified" : "";
  const inviteCount = inviteError ? "—" : invitations.length;
  const metrics = [
    { icon: Boxes, title: "Organizations", value: organizations.length, description: "Active workspaces" },
    { icon: Folder, title: "Active Projects", value: activeOrg ? projects.length : "—", description: activeOrg ? `Configured projects in ${activeOrg.name}` : "No workspace selected" },
    { icon: Mail, title: "Pending Invites", value: inviteCount, description: "Workspace invitations", loading: loadingInvites },
    { icon: ShieldCheck, title: "Identity Status", value: identity, description: user?.email, tone: identityTone },
  ];

  return (
    <div className="personal-dashboard">
      <header className="personal-welcome">
        <div>
          <h1>Welcome back{user?.name ? `, ${user.name}` : ""} <span aria-hidden="true">👋</span></h1>
          <p>Your APIShield personal workspace and organization credentials.</p>
        </div>
        <div className="personal-actions">
          <Link className="personal-button" to="/settings/personal"><Settings size={17} aria-hidden="true" />Account Settings</Link>
          <button className="personal-button is-primary" type="button" onClick={openCreateOrganization}><Plus size={18} aria-hidden="true" />New Organization</button>
        </div>
      </header>

      <section className="personal-metrics" aria-label="Workspace metrics">
        {metrics.map(({ icon: Icon, title, value, description, tone, loading }) => (
          <div className="personal-card personal-metric" key={title} aria-busy={loading || undefined}>
            <span className="personal-icon"><Icon size={25} strokeWidth={1.7} aria-hidden="true" /></span>
            <div>
              <h2>{title}</h2>
              {loading ? <span className="personal-skeleton" aria-hidden="true" /> : <strong className={tone}>{value}</strong>}
              {description && <p>{description}</p>}
            </div>
          </div>
        ))}
      </section>

      <div className="personal-columns">
        <section aria-labelledby="personal-organizations">
          <div className="personal-section-heading">
            <h2 id="personal-organizations"><Boxes size={22} aria-hidden="true" />Your Organizations ({organizations.length})</h2>
            <button className="personal-text-action" type="button" onClick={openCreateOrganization}><Plus size={17} aria-hidden="true" />New Organization</button>
          </div>
          {!organizations.length ? (
            <div className="personal-card personal-empty">
              <p>You are not a member of any organization yet.</p>
              <button className="personal-button is-primary" type="button" onClick={openCreateOrganization}><Plus size={17} aria-hidden="true" />Create Organization</button>
            </div>
          ) : (
            <div className="personal-org-list">
              <ListPagination pagination={orgPagination} label="Organizations" />
              {orgPagination.items.map((org) => (
                <article className="personal-card personal-organization" key={org._id}>
                  <span className="personal-icon personal-initial" aria-hidden="true">{org.name?.trim().charAt(0).toUpperCase() || "O"}</span>
                  <div className="personal-org-info">
                    <h3>{org.name}</h3>
                    {org.role && <p className="personal-role">Role: {org.role}</p>}
                    {org.description && <p>{org.description}</p>}
                  </div>
                  <button className="personal-text-action" type="button" onClick={() => handleEnterOrg(org)}>Enter Workspace <ArrowRight size={17} aria-hidden="true" /></button>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="personal-side-panels">
          <section className="personal-card personal-panel" aria-labelledby="personal-invitations" aria-busy={loadingInvites}>
            <h2 id="personal-invitations"><Mail size={22} aria-hidden="true" />Pending Invitations{!loadingInvites && !inviteError && ` (${inviteCount})`}</h2>
            {actionError && <p className="personal-error" role="alert">{actionError}</p>}
            {loadingInvites ? (
              <div className="personal-panel-state" role="status"><span className="personal-skeleton" aria-hidden="true" /><span className="sr-only">Checking invitations…</span></div>
            ) : inviteError ? (
              <div className="personal-panel-state" role="status">{inviteError} <button className="personal-text-action" type="button" onClick={loadPendingInvitations}>Retry</button></div>
            ) : !invitations.length ? (
              <p className="personal-panel-state personal-empty-invites">No pending invitations.</p>
            ) : (
              <div>
                <ListPagination pagination={invitationPagination} label="Invitations" />
                {invitationPagination.items.map((invite) => {
                  const expired = Boolean(invite.expiresAt && new Date(invite.expiresAt) <= new Date());
                  return (
                    <article className="personal-invitation" key={invite._id}>
                      <h3>{invite.organizationId?.name || "Workspace Invitation"}</h3>
                      <p className="personal-role">Invited role: {invite.role}</p>
                      {expired && <p>Invitation expired</p>}
                      <div className="personal-actions" aria-busy={pendingInviteId === invite._id}>
                        <button className="personal-button is-primary" type="button" disabled={Boolean(pendingInviteId) || expired} onClick={() => respondToInvitation(invite._id, "accept")}><Check size={15} aria-hidden="true" />Accept</button>
                        <button className="personal-button" type="button" disabled={Boolean(pendingInviteId) || expired} onClick={() => respondToInvitation(invite._id, "reject")}><X size={15} aria-hidden="true" />Reject</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          <section className="personal-card personal-panel" aria-labelledby="personal-shortcuts">
            <h2 id="personal-shortcuts"><Zap size={22} aria-hidden="true" />Personal Shortcuts</h2>
            <Link className="personal-shortcut" to="/profile"><UserRound size={18} aria-hidden="true" /><span>View Profile &amp; Identifiers</span><ArrowRight size={16} aria-hidden="true" /></Link>
            <Link className="personal-shortcut" to="/settings/personal"><ShieldCheck size={18} aria-hidden="true" /><span>Account &amp; Security Settings</span><ArrowRight size={16} aria-hidden="true" /></Link>
          </section>
        </div>
      </div>

      <section className="personal-card personal-docs" aria-labelledby="personal-docs">
        <h2 id="personal-docs">Manage your organizations,<br /> projects and API access in one place.</h2>
        <div className="personal-actions">
          <a className="personal-button is-primary" href="/#how-it-works">View Documentation <ArrowRight size={17} aria-hidden="true" /></a>
          <a className="personal-button" href="/#features"><BookOpen size={18} aria-hidden="true" />Explore Features</a>
        </div>
      </section>

      <CreateOrgModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
    </div>
  );
}
