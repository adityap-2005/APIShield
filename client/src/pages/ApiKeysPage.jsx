import SearchField from "../components/SearchField";
import "./keys/keys.css";
import ListPagination from "../components/ListPagination";
import { useListPagination } from "../utils/useListPagination";
/**
 * ApiKeysPage.jsx
 *
 * Professional API Key management console.
 * Real backend data only. Hierarchy: Organization -> Project -> API Key
 */

import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import projectsApi from "../api/projects";
import apiKeysApi from "../api/apiKeys";

import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import Modal from "../components/Modal";
import ConfirmModal from "../components/ConfirmModal";
import { canManageApiKeys } from "../utils/permissions";

import {
  KeyRound,
  Plus,
  Copy,
  Check,
  Ban,
  RefreshCw,
  Archive,
  AlertTriangle,
  ShieldOff,
  Trash2,
  Zap,
} from "lucide-react";

const keyFilters = ["All", "Active", "Revoked", "Expired", "Archived"];

function keyStatus(key, now) {
  if (key.status === "ACTIVE") return key.expiresAt && Date.parse(key.expiresAt) <= now ? "Expired" : "Active";
  return { REVOKED: "Revoked", EXPIRED: "Expired", ARCHIVED: "Archived" }[key.status] ?? "Unknown";
}

function formatKeyDate(value, fallback, includeTime = false) {
  if (!value || !Number.isFinite(Date.parse(value))) return fallback;
  const date = new Date(value);
  return includeTime ? date.toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : date.toLocaleDateString();
}

export default function ApiKeysPage() {
  const { activeOrg, activeProject } = useOrg();
  const [params] = useSearchParams();
  return <ScopedApiKeys key={JSON.stringify([activeOrg?._id, params.get("projectId") || activeProject?._id])} />;
}

function ScopedApiKeys() {
  const { activeOrg, activeProject } = useOrg();
  const [searchParams] = useSearchParams();

  const [selectedKeyDetails, setSelectedKeyDetails] = useState(null);
  const [detailsPending, setDetailsPending] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [projects, setProjects] = useState([]);
  const keyRequest = useRef(0);
  const selectedProjectId = searchParams.get("projectId") || activeProject?._id || projects[0]?._id || "";
  const [apiKeys, setApiKeys] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [error, setError] = useState("");
  const [keyLoadError, setKeyLoadError] = useState("");

  // Modals state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [createdSecret, setCreatedSecret] = useState(null);
  const [secretAction, setSecretAction] = useState("generated");
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  // Form State
  const [keyName, setKeyName] = useState("");
  const [keyDescription, setKeyDescription] = useState("");
  const [expirationPreset, setExpirationPreset] = useState("NEVER");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Confirmation state
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    keyId: null,
    title: "",
    description: "",
    confirmText: "",
    action: null,
    loading: false,
  });

  // Load Projects
  useEffect(() => {
    if (!activeOrg?._id) return;
    loadProjects();
  }, [activeOrg]);

  // Load Keys when project changes
  useEffect(() => {
    setApiKeys([]);
    if (selectedProjectId && activeOrg?._id) {
      loadApiKeys(selectedProjectId);
    } else {
      keyRequest.current += 1;
      setKeyLoadError("");
      setLoadingKeys(false);
    }
  }, [selectedProjectId, activeOrg]);

  useEffect(() => {
    setShowGenerateModal(false);
    setCreatedSecret(null);
    setSelectedKeyDetails(null);
    setConfirmState((prev) => ({ ...prev, isOpen: false }));
  }, [selectedProjectId]);

  const loadProjects = async () => {
    try {
      setLoadingProjects(true);
      setError("");
      const res = await projectsApi.getAll(activeOrg._id);
      const list = res.data?.data || [];
      setProjects(list);
    } catch {
      setError("Failed to load workspace projects.");
    } finally {
      setLoadingProjects(false);
    }
  };

  const loadApiKeys = async (projectId) => {
    const request = ++keyRequest.current;
    try {
      setLoadingKeys(true);
      setKeyLoadError("");
      const res = await apiKeysApi.getAll(activeOrg._id, projectId);
      if (request === keyRequest.current) setApiKeys(res.data?.data || []);
    } catch {
      if (request !== keyRequest.current) return;
      setKeyLoadError("Failed to load API keys.");
    } finally {
      if (request === keyRequest.current) setLoadingKeys(false);
    }
  };

  const handleGenerateKey = async (e) => {
    e.preventDefault();
    if (submitting || !canManage) return;
    if (!keyName.trim()) {
      setModalError("Key name is required.");
      return;
    }

    try {
      setSubmitting(true);
      setModalError("");

      let expiresAt;
      if (expirationPreset === "30_DAYS") {
        expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      } else if (expirationPreset === "90_DAYS") {
        expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      } else if (expirationPreset === "1_YEAR") {
        expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      }

      const res = await apiKeysApi.create(activeOrg._id, selectedProjectId, {
        name: keyName.trim(),
        description: keyDescription.trim() || undefined,
        expiresAt,
      });

      const data = res.data?.data;
      if (data?.apiKey || data?.key || data?.secret) {
        setCreatedSecret(data.apiKey || data.key || data.secret);
        setSecretAction("generated");
      }
      setKeyName("");
      setKeyDescription("");
      await loadApiKeys(selectedProjectId);
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to generate API key.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRotateKey = (keyItem) => {
    setConfirmState({
      isOpen: true,
      keyId: keyItem._id,
      title: "Rotate API Key",
      description: `Are you sure you want to rotate "${keyItem.name}"? The current secret will stop working and a new secret will be shown once. Save it immediately.`,
      confirmText: "Rotate Key",
      variant: "warning",
      action: async () => {
        try {
          setConfirmState((prev) => ({ ...prev, loading: true }));
          const res = await apiKeysApi.rotate(
            activeOrg._id,
            selectedProjectId,
            keyItem._id
          );
          const data = res.data?.data;
          const newSecret = data?.apiKey || data?.key || data?.secret;

          if (!newSecret) {
            throw new Error("The rotation response did not include a new secret.");
          }

          setCreatedSecret(newSecret);
          setSecretAction("rotated");
          setCopiedSecret(false);
          setShowGenerateModal(true);
          setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
          await loadApiKeys(selectedProjectId);
        } catch (err) {
          setConfirmState((prev) => ({ ...prev, loading: false, error: err.response?.data?.message || err.message || "Failed to rotate API key." }));
        }
      },
    });
  };

  const closeSecretModal = () => {
    setShowGenerateModal(false);
    setCreatedSecret(null);
    setCopiedSecret(false);
    setCopyFailed(false);
  };

  const handleRevokeKey = (keyItem) => {
    setConfirmState({
      isOpen: true,
      keyId: keyItem._id,
      title: "Revoke API Key",
      description: `Are you sure you want to revoke "${keyItem.name}"? Applications using this key will immediately be blocked by the Gateway.`,
      confirmText: "Revoke Key",
      action: async () => {
        try {
          setConfirmState((prev) => ({ ...prev, loading: true }));
          await apiKeysApi.revoke(activeOrg._id, selectedProjectId, keyItem._id);
          setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
          await loadApiKeys(selectedProjectId);
        } catch (err) {
          setConfirmState((prev) => ({ ...prev, loading: false, error: err.response?.data?.message || "Failed to revoke API key." }));
        }
      },
    });
  };

  const handleArchiveKey = (keyItem) => {
    setConfirmState({
      isOpen: true,
      keyId: keyItem._id,
      title: "Archive API Key",
      description: `Are you sure you want to archive "${keyItem.name}"? This API key will be permanently retired and will no longer be able to authenticate requests. Historical audit and usage logs will be preserved.`,
      confirmText: "Archive Key",
      variant: "warning",
      action: async () => {
        try {
          setConfirmState((prev) => ({ ...prev, loading: true }));
          await apiKeysApi.archive(activeOrg._id, selectedProjectId, keyItem._id);
          setConfirmState((prev) => ({ ...prev, isOpen: false, loading: false }));
          await loadApiKeys(selectedProjectId);
        } catch (err) {
          setConfirmState((prev) => ({ ...prev, loading: false, error: err.response?.data?.message || "Failed to archive API key." }));
        }
      },
    });
  };

  async function openKeyDetails(key) {
    const scope = { orgId: activeOrg._id, projectId: selectedProjectId };
    setDetailsError("");
    setDetailsPending(true);
    setSelectedKeyDetails({ ...key, ...scope });
    try {
      const { data } = await apiKeysApi.getById(scope.orgId, scope.projectId, key._id);
      setSelectedKeyDetails({ ...data.data, ...scope });
    } catch (err) {
      setDetailsError(err.response?.data?.message || "Failed to load key details.");
    } finally {
      setDetailsPending(false);
    }
  }

  async function saveKeyDetails(event) {
    event.preventDefault();
    if (!canManage || detailsPending || selectedKeyDetails.status !== "ACTIVE") return;
    const { _id, orgId, projectId, name, description } = selectedKeyDetails;
    setDetailsPending(true);
    setDetailsError("");
    try {
      await apiKeysApi.update(orgId, projectId, _id, { name: name.trim(), description });
      setSelectedKeyDetails(null);
      await loadApiKeys(projectId);
    } catch (err) {
      setDetailsError(err.response?.data?.message || "Failed to update key.");
    } finally {
      setDetailsPending(false);
    }
  }

  function confirmDeleteKey(key = selectedKeyDetails) {
    if (!canManage || key?.status !== "ARCHIVED") return;
    const { _id, orgId, projectId, name } = key;
    setSelectedKeyDetails(null);
    setConfirmState({
      isOpen: true,
      title: "Delete API key",
      description: `Permanently delete ${name}?`,
      confirmText: "Delete key",
      loading: false,
      action: async () => {
        setConfirmState((prev) => ({ ...prev, loading: true }));
        try {
          await apiKeysApi.delete(orgId, projectId, _id);
          setConfirmState((prev) => ({ ...prev, isOpen: false }));
          await loadApiKeys(projectId);
        } catch (err) {
          setConfirmState((prev) => ({ ...prev, description: err.response?.data?.message || "Failed to delete key." }));
        } finally {
          setConfirmState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  }

  const currentProject = projects.find((project) => project._id === selectedProjectId);
  const canManage = canManageApiKeys(currentProject);
  const counts = Object.fromEntries(keyFilters.map((state) => [state, 0]));
  counts.All = apiKeys.length;
  const now = Date.now();
  for (const key of apiKeys) {
    const state = keyStatus(key, now);
    if (state in counts) counts[state] += 1;
  }
  const rotated = apiKeys.filter((key) => {
    const timestamp = Date.parse(key.lastRotatedAt ?? key.rotatedAt);
    return timestamp >= now - 30 * 86400000 && timestamp <= now;
  }).length;
  const term = query.trim().toLowerCase();
  const filtered = apiKeys.filter((key) => (filter === "All" || keyStatus(key, now) === filter) &&
    (!term || [key.name, key.publicKeyId].some((value) => value?.toLowerCase().includes(term))));
  const pagination = useListPagination(filtered, JSON.stringify([selectedProjectId, filter, term]));
  const available = selectedProjectId && !loadingProjects && !loadingKeys && !error && !keyLoadError;
  const metrics = [
    [KeyRound, "Total API Keys", counts.All, "Across this project"],
    [Zap, "Active Keys", counts.Active, "Currently active"],
    [RefreshCw, "Rotated Keys", rotated, "In the last 30 days"],
    [ShieldOff, "Revoked Keys", counts.Revoked, "No longer valid"],
  ];

  function openGenerate() {
    setCreatedSecret(null);
    setCopiedSecret(false);
    setCopyFailed(false);
    setModalError("");
    setSecretAction("generated");
    setShowGenerateModal(true);
  }

  return (
    <div className="keys-ui">
      <header className="keys-header">
        <div>
          <nav aria-label="Breadcrumb"><span>{currentProject?.name || "Project"}</span><span aria-hidden="true">/</span><span aria-current="page">API Keys</span></nav>
          <h1>API Keys</h1>
          <p>Credentials used to authenticate and authorize client application traffic.</p>
        </div>
        {canManage && <button type="button" className="keys-button keys-primary" onClick={openGenerate}><Plus size={16} aria-hidden="true" />Generate API Key</button>}
      </header>
      <section className="keys-metrics" aria-label="API key statistics">
        {metrics.map(([Icon, label, value, description]) => (
          <article className="keys-card keys-metric" key={label}>
            <span className="keys-icon"><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span>
            <div><h2>{label}</h2><strong>{available ? value : "—"}</strong><p>{description}</p></div>
          </article>
        ))}
      </section>
      <div className="keys-toolbar">
        <div className="keys-filters" aria-label="Key status filters">
          {keyFilters.map((state) => <button type="button" key={state} aria-pressed={filter === state} onClick={() => setFilter(state)}>{state} ({available ? counts[state] : "—"})</button>)}
        </div>
        <div className="keys-search"><SearchField label="Search API keys" value={query} onChange={setQuery} /></div>
      </div>
      {loadingProjects || loadingKeys ? <LoadingSpinner message={loadingProjects ? "Loading workspace projects..." : "Loading API keys..."} />
        : error ? <ErrorMessage message={error} onRetry={loadProjects} />
        : keyLoadError ? <ErrorMessage message={keyLoadError} onRetry={() => loadApiKeys(selectedProjectId)} />
        : !filtered.length ? (
          <div className="keys-card keys-empty">
            <span className="keys-icon"><KeyRound size={22} aria-hidden="true" /></span>
            <h2>{!selectedProjectId ? "Select a project" : term || filter !== "All" ? "No matching API keys" : "No API keys yet"}</h2>
            {term || filter !== "All" ? <button type="button" className="keys-button" onClick={() => { setQuery(""); setFilter("All"); }}>Clear filters</button>
              : canManage && <button type="button" className="keys-button keys-primary" onClick={openGenerate}>Generate API Key</button>}
          </div>
        ) : (
          <>
            <ListPagination pagination={pagination} label="API keys" />
            <div className="keys-card keys-table" role="region" aria-label="API keys table" tabIndex={0}>
              <table>
                <thead><tr><th>Key Name</th><th>Created</th><th>Last Used</th><th>Expires</th><th>Last Rotated</th><th>Status</th>{canManage && <th>Actions</th>}</tr></thead>
                <tbody>{pagination.items.map((key) => {
                  const state = keyStatus(key, now);
                  return <tr key={key._id}>
                    <th scope="row"><div className="keys-identity"><span className="keys-icon"><KeyRound size={18} aria-hidden="true" /></span>
                      <div><button type="button" onClick={() => openKeyDetails(key)}>{key.name}</button><small>{key.publicKeyId || "Identifier unavailable"}</small></div>
                    </div></th>
                    <td>{formatKeyDate(key.createdAt, "—")}</td><td>{formatKeyDate(key.lastUsedAt, "Never", true)}</td>
                    <td>{formatKeyDate(key.expiresAt, "Never")}</td><td>{formatKeyDate(key.lastRotatedAt ?? key.rotatedAt, "Never", true)}</td>
                    <td><span className={`keys-status keys-${state.toLowerCase()}`}>{state}</span></td>
                    {canManage && <td><div className="keys-actions">
                      {state === "Active" && <>
                        <button type="button" className="keys-icon-button" title="Rotate Key" aria-label={`Rotate ${key.name}`} onClick={() => handleRotateKey(key)}><RefreshCw size={15} aria-hidden="true" /></button>
                        <button type="button" className="keys-icon-button is-danger" title="Revoke Key" aria-label={`Revoke ${key.name}`} onClick={() => handleRevokeKey(key)}><Ban size={15} aria-hidden="true" /></button>
                      </>}
                      {state !== "Archived" && <button type="button" className="keys-icon-button" title="Archive Key" aria-label={`Archive ${key.name}`} onClick={() => handleArchiveKey(key)}><Archive size={15} aria-hidden="true" /></button>}
                      {state === "Archived" && <button type="button" className="keys-icon-button is-danger" title="Delete archived key" aria-label={`Delete archived ${key.name}`} onClick={() => confirmDeleteKey({ ...key, orgId: activeOrg._id, projectId: selectedProjectId })}><Trash2 size={15} aria-hidden="true" /></button>}
                    </div></td>}
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </>
        )}
      {/* ── GENERATE KEY MODAL ──────────────────────────────────────────────── */}
      <div className="keys-dialog">
      <Modal
        isOpen={showGenerateModal}
        onClose={() => !submitting && closeSecretModal()}
        title={createdSecret ? `API Key ${secretAction === "rotated" ? "Rotated" : "Generated"}` : "Generate API Key"}
      >
        {createdSecret ? (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <span className="font-semibold block">Copy your API key now</span>
                <span className="text-[11px] text-amber-300/80 mt-0.5 block">
                  This secret will not be shown again once this dialog is closed. Save it immediately.
                </span>
              </div>
            </div>

            <div>
              <label className="label">Generated Secret Key</label>
              <div className="flex items-center justify-between p-2.5 bg-[#070b12] border border-white/10 rounded-lg font-mono text-xs text-emerald-400 break-all">
                <span>{createdSecret}</span>
                <button
                  type="button"
                  aria-label={copiedSecret ? "Key copied" : "Copy API key"}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(createdSecret);
                      setCopiedSecret(true);
                      setCopyFailed(false);
                    } catch {
                      setCopiedSecret(false);
                      setCopyFailed(true);
                    }
                  }}
                  className="ml-2 p-1.5 rounded bg-white/10 hover:bg-white/20 text-white shrink-0"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {copyFailed && <p className="keys-dialog-error" role="status">Could not copy. Select the key to copy it manually.</p>}
            <div className="flex justify-end pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={closeSecretModal}
                className="btn-primary text-xs"
              >
                I have saved my key
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGenerateKey} className="space-y-4">
            {modalError && (
              <div className="p-3 bg-red-950/60 border border-red-800/60 rounded-md text-red-300 text-xs">
                {modalError}
              </div>
            )}

            <div>
              <label htmlFor="api-keys-page-key-name" className="label">Key Name *</label>
              <input id="api-keys-page-key-name"
                type="text"
                placeholder="e.g. Production Mobile App, CI/CD Deployment Key"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                className="input"
                required
                data-dialog-initial-focus
              />
            </div>

            <div>
              <label htmlFor="api-keys-page-expiration" className="label">Expiration</label>
              <select id="api-keys-page-expiration"
                value={expirationPreset}
                onChange={(e) => setExpirationPreset(e.target.value)}
                className="input"
              >
                <option value="NEVER">Never expires</option>
                <option value="30_DAYS">30 days</option>
                <option value="90_DAYS">90 days</option>
                <option value="1_YEAR">1 year</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="btn-secondary text-xs"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary text-xs"
                disabled={submitting}
              >
                {submitting ? "Generating..." : "Generate Key"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal isOpen={Boolean(selectedKeyDetails && selectedKeyDetails.orgId === activeOrg?._id && selectedKeyDetails.projectId === selectedProjectId)} onClose={() => !detailsPending && setSelectedKeyDetails(null)} title="API key details">
        {selectedKeyDetails && (
          <form onSubmit={saveKeyDetails} className="space-y-3">
            <label className="block">Name<input className="input" required disabled={!canManage || detailsPending} value={selectedKeyDetails.name} onChange={(e) => setSelectedKeyDetails({ ...selectedKeyDetails, name: e.target.value })} /></label>
            <label className="block">Description<textarea className="input" disabled={!canManage || detailsPending} value={selectedKeyDetails.description || ""} onChange={(e) => setSelectedKeyDetails({ ...selectedKeyDetails, description: e.target.value })} /></label>
            <p>Public identifier: {selectedKeyDetails.publicKeyId || "Unavailable"}</p>
            {detailsError && <p role="alert">{detailsError}</p>}
            {canManage && selectedKeyDetails.status === "ACTIVE" && <button className="btn-primary" disabled={detailsPending || !selectedKeyDetails.name.trim()}>Save key</button>}
            {canManage && selectedKeyDetails.status === "ARCHIVED" && <button type="button" className="btn-secondary" disabled={detailsPending} onClick={() => confirmDeleteKey()}>Delete archived key</button>}
          </form>
        )}
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmState.action}
        title={confirmState.title}
        description={<>{confirmState.description}{confirmState.error && <p className="keys-dialog-error" role="alert">{confirmState.error}</p>}</>}
        confirmText={confirmState.confirmText}
        loading={confirmState.loading}
        variant={confirmState.variant}
      />
      </div>
    </div>
  );
}
