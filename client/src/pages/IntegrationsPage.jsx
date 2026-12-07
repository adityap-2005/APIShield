import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, ChevronRight, Ellipsis, House, Info, KeyRound, Lock, Play, Plus, Settings2 } from "lucide-react";
import { useOrg } from "../context/OrgContext";
import integrationsApi from "../api/integrations";
import upstreamApisApi from "../api/upstreamApis";
import { getGatewayUrl } from "../api/gateway";
import { canManageIntegrations, canManageUpstreamApis } from "../utils/permissions";
import { projectDestination } from "../utils/workspaceNavigation";
import SearchField from "../components/SearchField";
import ListPagination from "../components/ListPagination";
import { useListPagination } from "../utils/useListPagination";
import Modal from "../components/Modal";
import ConfirmModal from "../components/ConfirmModal";
import AddIntegrationModal, { authLabels, integrationProvider, ProviderIcon } from "./integrations/AddIntegrationModal";
import "./integrations/integrations.css";

const filters = ["All", "Active", "Inactive"];
const isActive = (item) => item.status === "ACTIVE";
const dateLabel = (date) => date && Number.isFinite(Date.parse(date)) ? new Date(date).toLocaleString() : "—";
const countEndpoints = (count) => `${count} upstream ${count === 1 ? "API" : "APIs"}`;

function safeBaseUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.origin + url.pathname : "—";
  } catch {
    return "—";
  }
}

function Status({ item }) {
  return <span className={`ix-status${isActive(item) ? " ix-active" : ""}`}>{isActive(item) ? "Active" : item.status ? "Inactive" : "Unknown"}</span>;
}

function ActionMenu({ item, canManage, projectLink, onManage, onAction }) {
  const details = useRef(null);
  const close = () => { if (details.current) details.current.open = false; };

  function run(action) {
    details.current?.querySelector("summary")?.focus();
    close();
    onAction(action, item);
  }

  return (
    <details className="ix-menu" ref={details} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !details.current.open) return;
        close();
        event.currentTarget.querySelector("summary").focus();
      }}>
      <summary aria-label={`Actions for ${item.name}`}><Ellipsis size={18} aria-hidden="true" /></summary>
      <div>
        <Link to={projectLink} onClick={() => { close(); onManage(item); }}>Manage upstream APIs</Link>
        {canManage && <>
          <button type="button" onClick={() => run("rename")}>Rename</button>
          <button type="button" onClick={() => run("status")}>{isActive(item) ? "Disable" : "Enable"}</button>
        </>}
      </div>
    </details>
  );
}

function Routing({ api, gateway, projectLink, onManage }) {
  const [copyStatus, setCopyStatus] = useState("");

  async function copyEndpoint() {
    try {
      await navigator.clipboard.writeText(new URL(gateway, window.location.origin).href);
      setCopyStatus("Gateway endpoint copied.");
    } catch {
      setCopyStatus("Could not copy. Select the endpoint to copy it.");
    }
  }

  return (
    <section className="ix-subpanel">
      <h3><ArrowLeftRight size={16} aria-hidden="true" />Request Routing</h3>
      {!api ? <p className="ix-muted">This integration has no upstream APIs.</p> : (
        <>
          <dl className="ix-facts ix-routing-values">
            <div><dt>Upstream base URL</dt><dd>{safeBaseUrl(api.baseUrl)}</dd></div>
            <div><dt>Upstream path</dt><dd>{String(api.path || "/").split(/[?#]/, 1)[0]}</dd></div>
            <div><dt>Authentication</dt><dd>{authLabels[api.authentication?.type] ?? "Unavailable"}</dd></div>
          </dl>
          <div className="ix-gateway"><div><span>Gateway endpoint</span><code>{gateway}</code></div><button type="button" className="ix-button" onClick={copyEndpoint}>Copy endpoint</button></div>
          {copyStatus && <p className="ix-muted" role="status">{copyStatus}</p>}
        </>
      )}
      <Link className="ix-text-link" to={projectLink} onClick={onManage}>Manage upstream APIs <ChevronRight size={14} aria-hidden="true" /></Link>
    </section>
  );
}

function IntegrationDetails({ item, orgId, projectId, projectLink, canManage, canUpdateUpstream, onManage, onAction }) {
  const upstreams = item.upstreamApis ?? [];
  const [upstreamId, setUpstreamId] = useState("");
  const [tab, setTab] = useState("configuration");
  const api = upstreams.find((upstream) => upstream._id === upstreamId) ?? upstreams[0];
  const provider = integrationProvider(upstreams);
  const authType = api?.authentication?.type;
  const requiresCredential = ["API_KEY_HEADER", "API_KEY_QUERY", "BEARER_TOKEN"].includes(authType);
  const gateway = api ? getGatewayUrl(orgId, projectId, api._id) : "";
  const testQuery = new URLSearchParams({ projectId, integrationId: item._id, ...(api ? { upstreamApiId: api._id } : {}) });

  return (
    <section className="ix-detail" aria-labelledby="ix-detail-name">
      <header className="ix-detail-header">
        <ProviderIcon provider={provider} />
        <div className="ix-detail-name">
          <div><h2 id="ix-detail-name">{item.name}</h2><Status item={item} /></div>
          <p>{countEndpoints(upstreams.length)}</p>
        </div>
        <div className="ix-actions">
          {api && <Link className="ix-button" to={`/org/${orgId}/test-api?${testQuery}`}><Play size={14} aria-hidden="true" />Test API</Link>}
          <ActionMenu item={item} canManage={canManage} projectLink={projectLink} onManage={onManage} onAction={onAction} />
        </div>
      </header>
      <nav className="ix-tabs" aria-label="Integration details">
        <button type="button" aria-pressed={tab === "configuration"} onClick={() => setTab("configuration")}><Settings2 size={16} aria-hidden="true" />Configuration</button>
        <button type="button" aria-pressed={tab === "routing"} onClick={() => setTab("routing")}><ArrowLeftRight size={16} aria-hidden="true" />Request Routing</button>
      </nav>
      <div className="ix-detail-body">
        {api && (
          <label className="ix-upstream-select">Upstream API
            <select aria-label="Upstream API" value={api._id} onChange={(event) => setUpstreamId(event.target.value)}>
              {upstreams.map((upstream) => <option value={upstream._id} key={upstream._id}>{upstream.name}</option>)}
            </select>
          </label>
        )}
        {tab === "configuration" && (
          <div className="ix-detail-columns">
            <section className="ix-subpanel">
              <h3><Info size={16} aria-hidden="true" />Basic Information</h3>
              <dl className="ix-facts">
                <div><dt>Integration name</dt><dd>{item.name}</dd></div>
                <div><dt>Provider</dt><dd>{provider.name}</dd></div>
                <div className="ix-full"><dt>Upstream base URL</dt><dd>{safeBaseUrl(api?.baseUrl)}</dd></div>
                <div><dt>Created</dt><dd>{dateLabel(item.createdAt)}</dd></div>
                <div><dt>Updated</dt><dd>{dateLabel(item.updatedAt)}</dd></div>
              </dl>
            </section>
            <section className="ix-subpanel">
              <h3><Lock size={16} aria-hidden="true" />Credentials {requiresCredential && <span className="ix-encryption">AES-256-GCM</span>}</h3>
              {requiresCredential ? (
                <>
                  <div className="ix-secret"><KeyRound size={15} aria-hidden="true" /><span>{authLabels[authType]}</span><code aria-hidden="true">••••••••••••</code></div>
                  <p className="ix-muted">Credentials are stored encrypted.</p>
                  {api.authentication.keyName && <dl className="ix-facts"><div className="ix-full"><dt>{authType === "API_KEY_QUERY" ? "Query parameter" : "Header name"}</dt><dd>{api.authentication.keyName}</dd></div></dl>}
                </>
              ) : <p className="ix-muted">{authType === "NONE" ? "This upstream API does not require a credential." : "Credential information is unavailable."}</p>}
            </section>
          </div>
        )}
        <Routing key={api?._id ?? "none"} api={api} gateway={gateway} projectLink={projectLink} onManage={() => onManage(item)} />
        <footer className="ix-detail-footer">
          <div><Status item={item} /><span>{countEndpoints(upstreams.length)}</span>{api?.lastUsed && <span>Last used {dateLabel(api.lastUsed)}</span>}</div>
          {canUpdateUpstream && requiresCredential && <button type="button" className="ix-button" onClick={() => onAction("credential", item, api)}><KeyRound size={15} aria-hidden="true" />Update Credential</button>}
        </footer>
      </div>
    </section>
  );
}

function EditDialog({ action, busy, error, onClose, onSave }) {
  const id = useId();
  const isRename = action.kind === "rename";
  const [value, setValue] = useState(isRename ? action.item.name : "");
  return (
    <div className="ix-dialog">
      <Modal isOpen title={isRename ? "Rename Integration" : "Update Credential"} onClose={onClose} size="sm">
        <form onSubmit={(event) => { event.preventDefault(); onSave(value); }}>
          {error && <p className="ix-error" role="alert">{error}</p>}
          <label className="ix-edit-label" htmlFor={id}>{isRename ? "Integration name" : "New upstream credential"}</label>
          <input id={id} type={isRename ? "text" : "password"} autoComplete={isRename ? undefined : "new-password"} data-dialog-initial-focus
            value={value} onChange={(event) => setValue(event.target.value)} disabled={busy} required />
          <div className="ix-dialog-actions">
            <button type="button" className="ix-button" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="ix-button ix-primary" disabled={busy || !value.trim() || (isRename && value.trim() === action.item.name)}>{busy ? "Saving…" : "Save Changes"}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ProjectIntegrations({ org, project, rows, status, refresh, switchIntegration }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const saving = useRef(false);
  const canManage = canManageIntegrations(org, project);
  const canUpdateUpstream = canManageUpstreamApis(org, project);
  const projectId = project._id;
  const projectLink = `/org/${org._id}/upstream-apis?projectId=${encodeURIComponent(projectId)}`;
  const requestedAction = searchParams.get("action");

  useEffect(() => {
    if (requestedAction !== "create" || !canManage) return;
    setCreateOpen(true);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("action");
      return next;
    }, { replace: true });
  }, [requestedAction, canManage, setSearchParams]);

  const counts = { All: rows.length, Active: rows.filter(isActive).length };
  counts.Inactive = counts.All - counts.Active;
  const term = query.trim().toLowerCase();
  const matches = rows.filter((item) => (filter === "All" || (filter === "Active") === isActive(item)) &&
    (!term || [item.name, ...(item.upstreamApis ?? []).map((api) => api.name)].some((name) => name?.toLowerCase().includes(term))));
  const pagination = useListPagination(matches, JSON.stringify([query, filter]));
  const selected = pagination.items.find((item) => item._id === selectedId) ?? pagination.items[0];

  function openAction(kind, item, api) {
    setError("");
    setFeedback("");
    setAction({ kind, item, api });
  }

  function closeAction() {
    if (!saving.current) setAction(null);
  }

  async function save(value) {
    if (!action || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    const { item, api, kind } = action;
    try {
      if (kind === "credential") {
        await upstreamApisApi.update(org._id, projectId, item._id, api._id, { upstreamCredential: value.trim() });
      } else {
        const payload = kind === "rename" ? { name: value.trim() } : { status: isActive(item) ? "DISABLED" : "ACTIVE" };
        await integrationsApi.update(org._id, projectId, item._id, payload);
      }
      setAction(null);
      setFeedback(kind === "credential" ? "Credential updated." : "Integration updated.");
      await refresh();
    } catch (err) {
      const message = err.response?.data?.message || "Could not save the changes.";
      setError(kind === "credential" ? String(message).split(value.trim()).join("[redacted]") : message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function created(id) {
    setCreateOpen(false);
    setFilter("All");
    setQuery("");
    pagination.setPage(1);
    if (id) setSelectedId(id);
    setFeedback("Integration created.");
    refresh();
  }

  const isLoading = status === "idle" || status === "loading";
  const hasError = status === "error";
  const toggleText = isActive(action?.item ?? {}) ? "Disable" : "Enable";

  return (
    <>
      <div className="ix-page-actions">
        {canManage && <button type="button" className="ix-button ix-primary" onClick={() => setCreateOpen(true)}><Plus size={16} aria-hidden="true" />Add Integration</button>}
      </div>
      {feedback && <p className="ix-feedback" role="status">{feedback}</p>}
      <div className="ix-toolbar">
        <div className="ix-filters" aria-label="Integration status filters">
          {filters.map((label) => <button type="button" key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label} ({counts[label]})</button>)}
        </div>
        <div className="ix-search"><SearchField label="Search integrations" value={query} onChange={setQuery} /></div>
      </div>
      {hasError && <div className="ix-state" role="alert">Could not load integrations. <button type="button" className="ix-button" onClick={refresh}>Retry</button></div>}
      <div className="ix-layout">
        <section className="ix-list" aria-label="Integrations list" aria-busy={isLoading}>
          {!hasError && (isLoading && !rows.length ? <div className="ix-state" role="status"><span className="ix-skeleton" />Loading integrations…</div> : !matches.length ? (
            <div className="ix-state">
              <p>{term || filter !== "All" ? "No matching integrations." : "No integrations configured."}</p>
              {term || filter !== "All" ? <button type="button" className="ix-button" onClick={() => { setQuery(""); setFilter("All"); }}>Clear filters</button>
                : canManage && <button type="button" className="ix-button" onClick={() => setCreateOpen(true)}>Add Integration</button>}
            </div>
          ) : (
            <>
              <ListPagination pagination={pagination} label="Integrations" />
              {pagination.items.map((item) => {
                const provider = integrationProvider(item.upstreamApis);
                return (
                  <article className={`ix-item${selected?._id === item._id ? " ix-selected" : ""}`} key={item._id}>
                    <button type="button" className="ix-item-select" aria-pressed={selected?._id === item._id} onClick={() => setSelectedId(item._id)}>
                      <ProviderIcon provider={provider} />
                      <span><strong>{item.name}</strong><small>{provider.id === "custom" ? countEndpoints(item.upstreamApis?.length ?? 0) : provider.description}</small></span>
                    </button>
                    <Status item={item} />
                    <ActionMenu item={item} canManage={canManage} projectLink={projectLink} onManage={switchIntegration} onAction={openAction} />
                  </article>
                );
              })}
            </>
          ))}
        </section>
        {!hasError && (selected
          ? <IntegrationDetails key={selected._id} item={selected} orgId={org._id} projectId={projectId} projectLink={projectLink} canManage={canManage}
              canUpdateUpstream={canUpdateUpstream} onManage={switchIntegration} onAction={openAction} />
          : <div className="ix-state ix-detail-empty">{isLoading ? <span className="ix-skeleton" /> : "Select an integration to view its configuration."}</div>)}
      </div>
      {createOpen && canManage && <AddIntegrationModal orgId={org._id} projectId={projectId} onCreated={created} onClose={() => setCreateOpen(false)} />}
      {action?.kind === "status" && canManage && (
        <div className="ix-dialog">
          <ConfirmModal isOpen title={`${toggleText} Integration`} onClose={closeAction} loading={busy} confirmText={toggleText} onConfirm={() => save("")}
            description={<>{toggleText} {action.item.name}? {toggleText === "Disable" ? "Gateway traffic through this integration will be blocked." : "Gateway routing will resume."}{error && <p className="ix-error" role="alert">{error}</p>}</>} />
        </div>
      )}
      {action && ((action.kind === "rename" && canManage) || (action.kind === "credential" && canUpdateUpstream)) &&
        <EditDialog key={`${action.kind}-${action.item._id}-${action.api?._id ?? ""}`} action={action} busy={busy} error={error} onClose={closeAction} onSave={save} />}
    </>
  );
}

export default function IntegrationsPage() {
  const { activeOrg, activeProject, projects, switchProject, switchIntegration, integrations, hierarchyStatus, fetchHierarchyResources } = useOrg();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedId = params.get("projectId") || activeProject?._id;
  const project = projects.find((item) => item._id === requestedId);

  return (
    <div className="integrations-workspace">
      <header className="ix-page-header">
        <div>
          <nav aria-label="Breadcrumb"><Link to="/" aria-label="Home"><House size={15} aria-hidden="true" /></Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">Integrations</span></nav>
          <h1>Integrations</h1>
          <p>Connect and manage your third-party APIs securely through APIShield.</p>
        </div>
        {projects.length > 0 && (
          <select className="ix-project" aria-label="Integration project" value={project?._id ?? ""} onChange={(event) => {
            const next = projects.find((item) => item._id === event.target.value);
            if (!next || next._id === requestedId) return;
            switchProject(next);
            const destination = projectDestination(location.pathname, location.search, next._id);
            if (destination) navigate(destination);
          }}>
            {!project && <option value="">Select a project</option>}
            {projects.map((item) => <option value={item._id} key={item._id}>Project: {item.name}</option>)}
          </select>
        )}
      </header>
      {project && project._id === activeProject?._id && activeOrg
        ? <ProjectIntegrations key={`${activeOrg._id}/${project._id}`} org={activeOrg} project={project} rows={integrations} status={hierarchyStatus}
            switchIntegration={switchIntegration} refresh={() => fetchHierarchyResources(activeOrg._id, project._id)} />
        : <div className="ix-state" role="status">{project ? "Loading project integrations…" : "Select a project to view its integrations."}</div>}
    </div>
  );
}
