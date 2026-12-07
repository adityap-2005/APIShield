import ListPagination from "../components/ListPagination";
import { useListPagination } from "../utils/useListPagination";
import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import projectsApi from "../api/projects";

import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import ConfirmModal from "../components/ConfirmModal";
import { canCreateProject, canDeleteProject } from "../utils/permissions";

import { ArrowRight, Blocks, Code2, Ellipsis, Folder, House, KeyRound, Plus, Trash2, Users } from "lucide-react";
import SearchField from "../components/SearchField";
import ProjectMetrics from "./projects/ProjectMetrics";
import { useProjectResources } from "./projects/projectResources";
import "./projects/projects.css";

export default function ProjectsPage() {
  const { activeOrg, addProject, removeProject } = useOrg();
  const params = useParams();
  const orgId = params.organizationId || activeOrg?._id;

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Confirm Modal
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    projectId: null,
    projectName: "",
    loading: false,
  });

  const loadProjects = async () => {
    if (!orgId) return;
    try {
      setLoading(true);
      setError("");
      const response = await projectsApi.getAll(orgId);
      setProjects(response.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [orgId]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (submitting || !canCreateProject(activeOrg)) return;
    if (!name.trim()) {
      setModalError("Project name is required.");
      return;
    }

    try {
      setSubmitting(true);
      setModalError("");
      const response = await projectsApi.create(orgId, name.trim(), description.trim() || undefined);
      if (activeOrg?._id === orgId && response.data?.data) addProject(response.data.data);
      setName("");
      setDescription("");
      setShowCreateModal(false);
      loadProjects();
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to create project.");
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteConfirm = (projectId, projectName) => {
    setConfirmState({
      isOpen: true,
      projectId,
      projectName,
      loading: false,
    });
  };

  const handleConfirmDelete = async () => {
    const { projectId } = confirmState;
    const project = projects.find((item) => item._id === projectId);
    if (confirmState.loading || !project || !canDeleteProject(activeOrg, project)) return;
    try {
      setConfirmState((prev) => ({ ...prev, loading: true, error: "" }));
      await projectsApi.delete(orgId, projectId);
      if (activeOrg?._id === orgId) removeProject(projectId);
      setConfirmState({ isOpen: false, projectId: null, projectName: "", loading: false });
      loadProjects();
    } catch (err) {
      setConfirmState((prev) => ({ ...prev, loading: false, error: err.response?.data?.message || "Failed to delete project." }));
    }
  };

  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const shown = projects.filter((project) => [project.name, project.slug, project.description].some((value) => value?.toLowerCase().includes(term)));
  const listPagination = useListPagination(shown, JSON.stringify([orgId, term]));
  const resources = useProjectResources(orgId, projects.filter((project) => project.projectRole).map((project) => project._id), true);
  const cleanRows = projects.map((project) => resources[project._id]);
  const total = (key) => cleanRows.length && cleanRows.every((row) => Number.isFinite(row?.[key]))
    ? cleanRows.reduce((sum, row) => sum + row[key], 0) : null;
  const members = cleanRows.length && cleanRows.every((row) => row?.members?.every(Boolean))
    ? new Set(cleanRows.flatMap((row) => row.members)).size : null;
  const metrics = [[Folder, "Total Projects", projects.length, "Visible projects"]];
  for (const [Icon, label, value, detail] of [
    [Blocks, "Total Integrations", total("integrations"), "Configured integrations"],
    [Code2, "Total APIs", total("upstreams"), "Upstream APIs across projects"],
    [Users, "Project Members", members, "Unique members across projects"],
  ]) if (value !== null) metrics.push([Icon, label, value, detail]);

  if (!orgId) return <EmptyState message="No active organization selected." />;

  return (
    <div className="projects-ui">
      <header className="project-header">
        <div>
          <nav aria-label="Breadcrumb"><Link to="/" aria-label="APIShield home"><House size={15} /></Link><span>/</span><span aria-current="page">Projects</span></nav>
          <h1>Projects</h1>
          <p>Manage projects, integrations, and member access within APIShield.</p>
        </div>
        {canCreateProject(activeOrg) && <button type="button" className="project-button project-primary" onClick={() => { setModalError(""); setShowCreateModal(true); }}><Plus size={17} aria-hidden="true" />Create Project</button>}
      </header>
      {loading ? <LoadingSpinner message="Loading projects..." /> : error ? <ErrorMessage message={error} onRetry={loadProjects} /> : (
        <>
          <ProjectMetrics metrics={metrics} />
          <div className="project-toolbar">
            <span className="project-filter">All ({projects.length})</span>
            <div className="project-search"><SearchField label="Search projects" value={query} onChange={setQuery} /></div>
          </div>
          {!shown.length ? <div className="project-card project-empty">
            <p>{term ? "No matching projects." : "No projects created yet in this organization."}</p>
            {term ? <button className="project-button" type="button" onClick={() => setQuery("")}>Clear search</button>
              : canCreateProject(activeOrg) && <button className="project-button" type="button" onClick={() => setShowCreateModal(true)}>Create First Project</button>}
          </div> : (
            <section className="project-list" aria-label="Projects list">
              <ListPagination pagination={listPagination} label="Projects" />
              {listPagination.items.map((project) => {
                const scope = `/org/${orgId}`;
                const query = `?projectId=${encodeURIComponent(project._id)}`;
                const counts = resources[project._id];
                return (
                  <article className="project-card project-row" key={project._id}>
                    <div className="project-identity">
                      <span className="project-icon"><Folder size={25} aria-hidden="true" /></span>
                      <div><h2>{project.name}</h2><p className="project-mono">slug: {project.slug}</p><p>{project.description || "No description provided."}</p></div>
                    </div>
                    <div className="project-row-metrics">
                      {[[Code2, "APIs", "upstream-apis", counts?.upstreams], [KeyRound, "Keys", "api-keys", counts?.keys], [Blocks, "Integrations", "integrations", counts?.integrations]].map(([Icon, label, route, value]) => (
                        <Link to={`${scope}/${route}${query}`} key={label}><span><Icon size={15} aria-hidden="true" />{label}</span><strong>{value ?? "—"}</strong></Link>
                      ))}
                    </div>
                    <div className="project-row-actions">
                      {canDeleteProject(activeOrg, project) && <details className="project-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
                        onKeyDown={(event) => { if (event.key === "Escape" && event.currentTarget.open) { event.currentTarget.open = false; event.currentTarget.querySelector("summary").focus(); } }}>
                        <summary aria-label={`Actions for ${project.name}`}><Ellipsis size={20} aria-hidden="true" /></summary>
                        <button type="button" onClick={(event) => {
                          const menu = event.currentTarget.closest("details");
                          menu.querySelector("summary").focus();
                          menu.open = false;
                          openDeleteConfirm(project._id, project.name);
                        }}><Trash2 size={14} aria-hidden="true" />Delete Project</button>
                      </details>}
                      <Link className="project-link" to={`${scope}/projects/${project._id}`}>Manage <ArrowRight size={15} aria-hidden="true" /></Link>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      <div className="project-dialog">
        <Modal isOpen={showCreateModal && canCreateProject(activeOrg)} onClose={() => !submitting && setShowCreateModal(false)} title="Create New Project">
          <form onSubmit={handleCreateProject}>
            {modalError && <p className="project-error" role="alert">{modalError}</p>}
            <label htmlFor="page-project-name">Project Name *</label>
            <input id="page-project-name" placeholder="e.g. Backend Platform" value={name} onChange={(event) => setName(event.target.value)} disabled={submitting} required data-dialog-initial-focus />
            <label htmlFor="page-project-description">Description</label>
            <textarea id="page-project-description" placeholder="Brief summary of services grouped in this project" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} disabled={submitting} />
            <div className="project-form-actions">
              <button type="button" className="project-button" onClick={() => setShowCreateModal(false)} disabled={submitting}>Cancel</button>
              <button type="submit" className="project-button project-primary" disabled={submitting}>{submitting ? "Creating…" : "Create Project"}</button>
            </div>
          </form>
        </Modal>
        <ConfirmModal isOpen={confirmState.isOpen} onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={handleConfirmDelete} title="Delete Project" loading={confirmState.loading} confirmText="Delete Project"
          description={<>Delete “{confirmState.projectName}”? Its integrations and API keys will be deleted.{confirmState.error && <p className="project-error" role="alert">{confirmState.error}</p>}</>} />
      </div>
    </div>
  );
}
