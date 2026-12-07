import ListPagination from "../components/ListPagination";
import { useListPagination } from "../utils/useListPagination";
import { useAuth } from "../context/AuthContext";
import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import projectsApi from "../api/projects";
import membersApi from "../api/members";

import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import Modal from "../components/Modal";
import ConfirmModal from "../components/ConfirmModal";
import { canAddProjectMember, canDeleteProject, canRemoveProjectMember, canUpdateProjectMemberRole } from "../utils/permissions";

import { ArrowRight, Blocks, Code2, Folder, KeyRound, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import ProjectMetrics from "./projects/ProjectMetrics";
import { useProjectResources } from "./projects/projectResources";
import "./projects/projects.css";

export default function ProjectDetailPage() {
  const params = useParams();
  return <ProjectDetails key={JSON.stringify([params.organizationId, params.projectId])} />;
}

function ProjectDetails() {
  const { projectId, organizationId } = useParams();
  const { activeOrg, organizations, activeProject, switchProject, updateProject, fetchProjects, removeProject } = useOrg();
  const { user } = useAuth();
  const navigate = useNavigate();

  const targetOrgId = organizationId || activeOrg?._id;

  const org = organizations.find((item) => item._id === targetOrgId);
  const [editingProject, setEditingProject] = useState(false);
  const [projectDraft, setProjectDraft] = useState({ name: "", description: "" });
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [project, setProject] = useState(null);
  const [projectMembers, setProjectMembers] = useState([]);
  const [orgMembers, setOrgMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Add Member Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Confirm Modal state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    actionType: null,
    membershipId: null,
    targetName: "",
    newRole: "",
    title: "",
    description: "",
    confirmText: "",
    variant: "danger",
    loading: false,
  });

  const request = useRef(0);
  const loadProjectData = async () => {
    if (!targetOrgId || !projectId) return;
    const version = ++request.current;
    try {
      setLoading(true);
      setError("");

      const [projectRes, membersRes, orgMembersRes] = await Promise.all([
        projectsApi.getById(targetOrgId, projectId),
        projectsApi.getMembers(targetOrgId, projectId),
        membersApi.getAll(targetOrgId).catch(() => ({ data: { data: [] } })),
      ]);

      if (version !== request.current) return;
      const pData = projectRes.data?.data;
      setProject(pData);
      if (pData && activeProject?._id !== pData._id) switchProject(pData);
      setProjectMembers(membersRes.data?.data || []);
      setOrgMembers(orgMembersRes.data?.data || []);
    } catch (err) {
      if (version === request.current) setError(err.response?.data?.message || "Failed to load project details.");
    } finally {
      if (version === request.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadProjectData();
    return () => { request.current += 1; };
  }, [targetOrgId, projectId]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (submitting || !canAddProjectMember(project)) return;
    if (!selectedMembershipId) {
      setModalError("Please select a member to add.");
      return;
    }

    try {
      setSubmitting(true);
      setModalError("");
      await projectsApi.addMember(targetOrgId, projectId, selectedMembershipId);
      setShowAddModal(false);
      setSelectedMembershipId("");
      loadProjectData();
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to add member to project.");
    } finally {
      setSubmitting(false);
    }
  };

  async function saveProject(event) {
    event.preventDefault();
    if (projectSaving || project?.projectRole !== "PROJECT_ADMIN" || !projectDraft.name.trim()) return;
    setProjectSaving(true);
    setProjectError("");
    try {
      const { data } = await projectsApi.update(targetOrgId, projectId, projectDraft.name.trim(), projectDraft.description.trim());
      setProject(data.data);
      updateProject(data.data);
      setEditingProject(false);
    } catch (error) {
      setProjectError(error.response?.data?.message || "Failed to update project.");
    } finally {
      setProjectSaving(false);
    }
  }

  const openRemoveConfirm = (membershipId, name) => {
    setConfirmState({
      isOpen: true,
      actionType: "remove",
      membershipId,
      targetName: name,
      newRole: "",
      title: "Remove Project Member",
      description: `Are you sure you want to remove ${name} from this project?`,
      confirmText: "Remove Member",
      variant: "danger",
      loading: false,
    });
  };

  const handleConfirmAction = async () => {
    const { actionType, membershipId, newRole } = confirmState;
    if (confirmState.loading || (actionType === "delete" && !canDeleteProject(org, project))) return;
    try {
      setConfirmState((prev) => ({ ...prev, loading: true, error: "" }));
      if (actionType === "remove") {
        await projectsApi.removeMember(targetOrgId, projectId, membershipId);
        setProjectMembers((prev) => prev.filter((m) => m.membershipId !== membershipId));
      }
      if (actionType === "role") {
        await projectsApi.updateMemberRole(targetOrgId, projectId, membershipId, newRole);
        await loadProjectData();
      }
      if (actionType === "delete") {
        await projectsApi.delete(targetOrgId, projectId);
        removeProject(projectId);
        navigate(`/org/${targetOrgId}/projects`);
      }
      if (actionType === "leave") {
        await projectsApi.leave(targetOrgId, projectId);
        await fetchProjects(targetOrgId);
        navigate(`/org/${targetOrgId}/projects`);
      }
      setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
    } catch (err) {
      setConfirmState((prev) => ({ ...prev, loading: false, error: err.response?.data?.message || "Failed to complete the action." }));
    }
  };

  const resources = useProjectResources(targetOrgId, project?.projectRole && project._id === projectId ? [projectId] : []);
  const listPagination = useListPagination(projectMembers, JSON.stringify([targetOrgId, projectId]));
  if (loading) return <LoadingSpinner message="Loading project overview..." />;
  if (error || !project) return <ErrorMessage message={error || "Project not found."} onRetry={loadProjectData} />;

  const availableOrgMembers = orgMembers.filter((member) => !projectMembers.some((assigned) => assigned.membershipId === member.membershipId));
  const counts = resources[projectId];
  const scope = `/org/${targetOrgId}`;
  const query = `?projectId=${encodeURIComponent(projectId)}`;
  const dateLabel = (value) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleDateString() : "—";
  const openEdit = () => {
    setProjectDraft({ name: project.name, description: project.description || "" });
    setProjectError("");
    setEditingProject(true);
  };
  const askToLeave = () => setConfirmState({
    isOpen: true, actionType: "leave", title: "Leave project",
    description: `Leave ${project.name}?`, confirmText: "Leave", variant: "warning", loading: false,
  });
  const canDelete = canDeleteProject(org, project);

  return (
    <div className="projects-ui">
      <header className="project-header">
        <div>
          <nav aria-label="Breadcrumb"><Link to={scope}>{org?.name || "Organization"}</Link><span>/</span>
            <Link to={`${scope}/projects`}>Projects</Link><span>/</span><span aria-current="page">{project.name}</span></nav>
          <div className="project-identity">
            <span className="project-icon"><Folder size={24} aria-hidden="true" /></span>
            <div><h1>{project.name}</h1><p className="project-mono">slug: {project.slug}</p><p>{project.description || "No description provided."}</p></div>
          </div>
        </div>
        <div className="project-actions">
          {project.projectRole && <button type="button" className="project-button" onClick={askToLeave}>Leave project</button>}
          {project.projectRole === "PROJECT_ADMIN" && <button type="button" className="project-button project-primary" onClick={openEdit}><Pencil size={15} aria-hidden="true" />Edit project</button>}
        </div>
      </header>
      <ProjectMetrics metrics={[
        [Blocks, "Integrations", counts?.integrations, "Configured integrations"],
        [Code2, "Upstream APIs", counts?.upstreams, "Configured endpoints"],
        [KeyRound, "Active API Keys", counts?.activeKeys, "Active, unexpired keys"],
        [Users, "Project Members", projectMembers.length, "Assigned members"],
      ]} />
      <div className="project-detail-grid">
        <section className="project-card project-panel">
          <h2>Project Information</h2>
          <dl className="project-facts">
            {[["Name", project.name], ["Slug", project.slug], ["Project ID", project._id], ["Description", project.description || "No description provided."], ["Created", dateLabel(project.createdAt)], ["Updated", dateLabel(project.updatedAt)]].map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </section>
        <section className="project-card project-panel">
          <h2>Project Resources</h2>
          {[[Blocks, "Integrations", "integrations"], [Code2, "Upstream APIs", "upstream-apis"], [KeyRound, "API Keys", "api-keys"]].map(([Icon, label, route]) => (
            <Link className="project-resource-link" to={`${scope}/${route}${query}`} key={label}><Icon size={16} aria-hidden="true" />{label}<ArrowRight size={15} aria-hidden="true" /></Link>
          ))}
        </section>
      </div>
      <section className="project-card project-panel">
        <div className="project-section-heading">
          <div><h2>Project Members</h2><p>Members assigned to this project workspace</p></div>
          {canAddProjectMember(project) && <button type="button" className="project-button project-primary" onClick={() => { setModalError(""); setShowAddModal(true); }}><UserPlus size={16} aria-hidden="true" />Add Member</button>}
        </div>
        <ListPagination pagination={listPagination} label="Project members" />
        {projectMembers.length ? (
          <div className="project-table" role="region" aria-label="Project member table" tabIndex={0}>
            <table>
              <thead><tr><th>Member</th><th>Role</th><th>Joined Date</th><th>Actions</th></tr></thead>
              <tbody>
                {listPagination.items.map((member) => {
                  const memberName = member.user?.name || "Project Member";
                  const initials = memberName.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
                  return (
                    <tr key={member.projectMembershipId || member.membershipId}>
                      <th scope="row"><div className="project-member"><span aria-hidden="true">{initials}</span><div>{memberName}<small>{member.user?.email}</small></div></div></th>
                      <td><span className="project-role">{member.projectRole}</span></td>
                      <td className="project-mono">{dateLabel(member.createdAt)}</td>
                      <td><div className="project-actions">
                        {(member.user?.id ?? member.user?._id) !== user?._id &&
                          canUpdateProjectMemberRole(org, project) &&
                          (member.projectRole !== "PROJECT_ADMIN" || ["OWNER", "ADMIN"].includes(org?.role)) && (
                          <button type="button" className="project-button" onClick={() => {
                            const newRole = member.projectRole === "PROJECT_ADMIN" ? "MEMBER" : "PROJECT_ADMIN";
                            setConfirmState({
                              isOpen: true, actionType: "role", membershipId: member.membershipId, newRole,
                              title: "Change project role", description: `Change ${memberName} to ${newRole}?`,
                              confirmText: "Change role", variant: "warning", loading: false,
                            });
                          }}>Change role</button>
                        )}
                        {canRemoveProjectMember(org, project, member.projectRole || member.role) && (
                          <button type="button" className="project-button project-danger" aria-label={`Remove ${memberName} from project`}
                            onClick={() => openRemoveConfirm(member.membershipId, memberName)}><Trash2 size={15} aria-hidden="true" /></button>
                        )}
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="project-empty">No members assigned to this project.</p>}
      </section>
      {canDelete && <section className="project-card project-panel project-section-heading">
        <div><h2>Danger Zone</h2><p>Permanently delete this project and its resources.</p></div>
        <button type="button" className="project-button project-danger" onClick={() => setConfirmState({
          isOpen: true, actionType: "delete", title: "Delete Project", confirmText: "Delete Project", variant: "danger", loading: false,
          description: `Delete “${project.name}”? Its integrations and API keys will be deleted.`,
        })}><Trash2 size={15} aria-hidden="true" />Delete Project</button>
      </section>}

      <div className="project-dialog">
        <Modal isOpen={editingProject && project.projectRole === "PROJECT_ADMIN"} onClose={() => !projectSaving && setEditingProject(false)} title="Edit project">
          <form onSubmit={saveProject}>
            {projectError && <p className="project-error" role="alert">{projectError}</p>}
            <label htmlFor="edit-project-name">Name</label><input id="edit-project-name" required disabled={projectSaving} data-dialog-initial-focus value={projectDraft.name} onChange={(event) => setProjectDraft({ ...projectDraft, name: event.target.value })} />
            <label htmlFor="edit-project-description">Description</label><textarea id="edit-project-description" disabled={projectSaving} value={projectDraft.description} onChange={(event) => setProjectDraft({ ...projectDraft, description: event.target.value })} />
            <div className="project-form-actions"><button type="button" className="project-button" onClick={() => setEditingProject(false)} disabled={projectSaving}>Cancel</button>
              <button type="submit" className="project-button project-primary" disabled={projectSaving || !projectDraft.name.trim()}>{projectSaving ? "Saving…" : "Save project"}</button></div>
          </form>
        </Modal>
        <Modal isOpen={showAddModal && canAddProjectMember(project)} onClose={() => !submitting && setShowAddModal(false)} title="Add Member to Project">
          <form onSubmit={handleAddMember}>
            {modalError && <p className="project-error" role="alert">{modalError}</p>}
            <label htmlFor="project-member-select">Select Organization Member</label>
            <select id="project-member-select" value={selectedMembershipId} disabled={submitting} required onChange={(event) => setSelectedMembershipId(event.target.value)} data-dialog-initial-focus>
              <option value="">Choose a member…</option>
              {availableOrgMembers.map((member) => <option key={member.membershipId} value={member.membershipId}>{member.user?.name} ({member.user?.email})</option>)}
            </select>
            <div className="project-form-actions"><button type="button" className="project-button" onClick={() => setShowAddModal(false)} disabled={submitting}>Cancel</button>
              <button type="submit" className="project-button project-primary" disabled={submitting}>{submitting ? "Adding…" : "Add to Project"}</button></div>
          </form>
        </Modal>
        <ConfirmModal isOpen={confirmState.isOpen} onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={handleConfirmAction} title={confirmState.title} confirmText={confirmState.confirmText}
          variant={confirmState.variant} loading={confirmState.loading}
          description={<>{confirmState.description}{confirmState.error && <p className="project-error" role="alert">{confirmState.error}</p>}</>} />
      </div>
    </div>
  );
}
