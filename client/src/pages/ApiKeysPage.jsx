import ListPagination from "../components/ListPagination";
import { useListPagination } from "../utils/useListPagination";
import integrationsApi from "../api/integrations";
/**
 * ApiKeysPage.jsx
 *
 * Professional API Key management console.
 * Real backend data only. Hierarchy: Organization -> Project -> API Key
 */

import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
} from "lucide-react";

export default function ApiKeysPage() {
  const { activeOrg, activeProject } = useOrg();
  const [searchParams] = useSearchParams();

  const [selectedKeyDetails, setSelectedKeyDetails] = useState(null);
  const [detailsPending, setDetailsPending] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [projects, setProjects] = useState([]);
  const keyRequest = useRef(0);
  const [selectedProjectId, setSelectedProjectId] = useState(
    searchParams.get("projectId") || activeProject?._id || ""
  );
  const [apiKeys, setApiKeys] = useState([]);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [error, setError] = useState("");

  // Modals state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [createdSecret, setCreatedSecret] = useState(null);
  const [secretAction, setSecretAction] = useState("generated");
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Form State
  const [keyEnvironments, setKeyEnvironments] = useState([]);
  const [keyEnvironmentId, setKeyEnvironmentId] = useState("");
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

  // Sync with activeProject
  useEffect(() => {
    setSelectedProjectId(searchParams.get("projectId") || activeProject?._id || "");
  }, [activeProject, searchParams]);

  // Load Keys when project changes
  useEffect(() => {
    setApiKeys([]);
    if (selectedProjectId && activeOrg?._id) {
      loadApiKeys(selectedProjectId);
    } else {
      keyRequest.current += 1;
      setLoadingKeys(false);
    }
  }, [selectedProjectId, activeOrg]);

  useEffect(() => {
    setShowGenerateModal(false);
    setCreatedSecret(null);
    setSelectedKeyDetails(null);
    setConfirmState((prev) => ({ ...prev, isOpen: false }));
  }, [selectedProjectId]);

  useEffect(() => {
    setKeyEnvironments([]);
    setKeyEnvironmentId("");
    const orgId = activeOrg?._id;
    if (!showGenerateModal || !orgId || !selectedProjectId) return;
    let current = true;
    async function loadEnvironments() {
      try {
        const { data } = await integrationsApi.getAll(orgId, selectedProjectId);
        const lists = await Promise.all(data.data.map(async (integration) => {
          const { data: response } = await integrationsApi.getEnvironments(orgId, selectedProjectId, integration._id);
          return response.data.filter((row) => row.status === "ACTIVE").map((row) => ({
            id: row._id, label: `${integration.name} / ${row.name}`
          }));
        }));
        if (current) setKeyEnvironments(lists.flat());
      } catch {
        if (current) setKeyEnvironments([]);
      }
    }
    loadEnvironments();
    return () => { current = false; };
  }, [showGenerateModal, activeOrg?._id, selectedProjectId]);

  const loadProjects = async () => {
    try {
      setLoadingProjects(true);
      setError("");
      const res = await projectsApi.getAll(activeOrg._id);
      const list = res.data?.data || [];
      setProjects(list);
      if (list.length > 0 && !selectedProjectId) {
        setSelectedProjectId(list[0]._id);
      }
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
      setError("");
      const res = await apiKeysApi.getAll(activeOrg._id, projectId);
      if (request === keyRequest.current) setApiKeys(res.data?.data || []);
    } catch {
      if (request !== keyRequest.current) return;
      setError("Failed to load API keys.");
    } finally {
      if (request === keyRequest.current) setLoadingKeys(false);
    }
  };

  const handleGenerateKey = async (e) => {
    e.preventDefault();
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
        ...(keyEnvironmentId && { environmentId: keyEnvironmentId }),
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
          setError(err.response?.data?.message || err.message || "Failed to rotate API key.");
          setConfirmState((prev) => ({ ...prev, loading: false }));
        }
      },
    });
  };

  const closeSecretModal = () => {
    setShowGenerateModal(false);
    setCreatedSecret(null);
    setCopiedSecret(false);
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
          setError(err.response?.data?.message || "Failed to revoke API key.");
          setConfirmState((prev) => ({ ...prev, loading: false }));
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
          setError(err.response?.data?.message || "Failed to archive API key.");
          setConfirmState((prev) => ({ ...prev, loading: false }));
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

  function confirmDeleteKey() {
    const { _id, orgId, projectId, name } = selectedKeyDetails;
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

  const currentProject = projects.find((p) => p._id === selectedProjectId);
  const canManage = canManageApiKeys(currentProject);

  const listPagination = useListPagination(apiKeys, activeOrg?._id + ":" + selectedProjectId);

  if (loadingProjects) {
    return <LoadingSpinner message="Loading workspace projects..." />;
  }

  return (
    <div className="space-y-6">
      <ListPagination pagination={listPagination} label="API keys" />
      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            API Keys
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Credentials used to authenticate and authorize client application traffic.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => {
              setCreatedSecret(null);
              setSecretAction("generated");
              setShowGenerateModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10b981] hover:bg-emerald-400 text-black font-semibold text-xs transition-colors shadow-sm shadow-emerald-500/20 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Generate API Key</span>
          </button>
        )}
      </div>

      {error && <ErrorMessage message={error} />}

      {/* ── API KEYS TABLE ─────────────────────────────────────────────────── */}
      {loadingKeys ? (
        <LoadingSpinner message="Loading API keys..." />
      ) : apiKeys.length === 0 ? (
        <div className="bg-[#0e131f] border border-white/10 rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4">
            <KeyRound className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-white mb-1">No API keys yet</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto mb-6">
            Generate an API access key to authenticate gateway requests.
          </p>
          {canManage && (
            <button
              onClick={() => {
                setCreatedSecret(null);
                setShowGenerateModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10b981] hover:bg-emerald-400 text-black font-semibold text-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Generate API Key</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-[#0e131f] border border-white/10 rounded-xl overflow-hidden shadow-sm">
          {/* Mobile Card List View (< 640px) */}
          <div className="sm:hidden divide-y divide-white/5">
            {listPagination.items.map((k) => {
              const isRevoked = k.status === "REVOKED";
              const isExpired = k.status === "EXPIRED" || (k.status === "ACTIVE" && Boolean(k.expiresAt) && new Date(k.expiresAt) <= new Date());
              const isArchived = k.status === "ARCHIVED";
              const isActive = k.status === "ACTIVE" && !isExpired;
              const safeKeyDisplay = k.publicKeyId || "Identifier unavailable";
              const statusLabel = isActive
                ? "ACTIVE"
                : isRevoked
                ? "REVOKED"
                : isExpired
                ? "EXPIRED"
                : isArchived
                ? "ARCHIVED"
                : k.status || "UNKNOWN";

              return (
                <div key={k._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-semibold text-white text-xs"><button type="button" className="text-left underline decoration-dotted" onClick={() => openKeyDetails(k)}>{k.name}</button></h4>
                      <p className="text-[11px] text-gray-400 font-mono mt-0.5">{safeKeyDisplay}</p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase shrink-0 ${
                        isActive
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : isRevoked
                          ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          : isArchived
                          ? "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                          : isExpired
                          ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          : "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-gray-400 pt-1 border-t border-white/5">
                    <div>
                      <span className="text-gray-500 block text-[10px]">Created:</span>
                      <span>{k.createdAt ? new Date(k.createdAt).toLocaleDateString() : "Active"}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 block text-[10px]">Last Used:</span>
                      <span>{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleTimeString() : "Never"}</span>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/5">
                      {isActive && (
                        <>
                          <button
                            onClick={() => handleRotateKey(k)}
                            className="px-2.5 py-1 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Rotate</span>
                          </button>
                          <button
                            onClick={() => handleRevokeKey(k)}
                            className="px-2.5 py-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Revoke</span>
                          </button>
                        </>
                      )}
                      {!isArchived && (
                        <button
                          onClick={() => handleArchiveKey(k)}
                          className="px-2.5 py-1 rounded-md bg-slate-500/10 hover:bg-slate-500/20 border border-slate-500/20 text-slate-300 text-xs font-mono inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                          <span>Archive</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (>= 640px) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-mono text-gray-400 uppercase tracking-wider">
                  <th className="px-4 py-3 font-medium">KEY NAME</th>
                  <th className="px-4 py-3 font-medium">CREATED</th>
                  <th className="px-4 py-3 font-medium">LAST USED</th>
                  <th className="px-4 py-3 font-medium">EXPIRES</th>
                  <th className="px-4 py-3 font-medium">LAST ROTATED</th>
                  <th className="px-4 py-3 font-medium">STATUS</th>
                  {canManage && <th className="px-4 py-3 font-medium text-right">ACTIONS</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {listPagination.items.map((k) => {
                  const isRevoked = k.status === "REVOKED";
                  const isExpired = k.status === "EXPIRED" || (k.status === "ACTIVE" && Boolean(k.expiresAt) && new Date(k.expiresAt) <= new Date());
                  const isArchived = k.status === "ARCHIVED";
                  const isActive = k.status === "ACTIVE" && !isExpired;

                  // Safe key display
                  const safeKeyDisplay = k.publicKeyId || "Identifier unavailable";
                  const statusLabel = isActive
                    ? "ACTIVE"
                    : isRevoked
                      ? "REVOKED"
                      : isExpired
                        ? "EXPIRED"
                        : isArchived
                          ? "ARCHIVED"
                          : k.status || "UNKNOWN";

                  return (
                    <tr key={k._id} className="hover:bg-white/[0.02] transition-colors">
                      {/* Key Name + Safe Identifier */}
                      <td className="px-4 py-3.5">
                        <div>
                          <div className="font-semibold text-white text-xs"><button type="button" className="text-left underline decoration-dotted" onClick={() => openKeyDetails(k)}>{k.name}</button></div>
                          <div className="text-[11px] text-gray-500 font-mono flex items-center gap-1.5 mt-0.5">
                            <span>{safeKeyDisplay}</span>
                          </div>
                        </div>
                      </td>

                      {/* Created */}
                      <td className="px-4 py-3.5 text-gray-400 font-mono text-[11px]">
                        {k.createdAt ? new Date(k.createdAt).toLocaleDateString() : "Active"}
                      </td>

                      {/* Last Used */}
                      <td className="px-4 py-3.5 text-gray-400 font-mono text-[11px]">
                        {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleTimeString() : "Never"}
                      </td>

                      {/* Expiration */}
                      <td className="px-4 py-3.5 text-gray-400 font-mono text-[11px]">
                        {k.expiresAt ? new Date(k.expiresAt).toLocaleDateString() : "Never"}
                      </td>

                      {/* Last Rotated */}
                      <td className="px-4 py-3.5 text-gray-400 font-mono text-[11px]">
                        {k.lastRotatedAt || k.rotatedAt
                          ? new Date(k.lastRotatedAt || k.rotatedAt).toLocaleString()
                          : "Never"}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 font-mono">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            isActive
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                              : isRevoked
                              ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                              : isArchived
                              ? "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                              : isExpired
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                              : "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>

                      {/* Actions */}
                      {canManage && (
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {isActive && (
                              <>
                                <button
                                  onClick={() => handleRotateKey(k)}
                                  className="p-1.5 rounded-md hover:bg-amber-500/10 text-gray-400 hover:text-amber-400 transition-colors cursor-pointer"
                                  title="Rotate Key"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleRevokeKey(k)}
                                  className="p-1.5 rounded-md hover:bg-rose-500/10 text-gray-400 hover:text-rose-400 transition-colors cursor-pointer"
                                  title="Revoke Key"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            {!isArchived && (
                              <button
                                onClick={() => handleArchiveKey(k)}
                                className="p-1.5 rounded-md hover:bg-slate-500/10 text-gray-400 hover:text-slate-300 transition-colors cursor-pointer"
                                title="Archive Key"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── GENERATE KEY MODAL ──────────────────────────────────────────────── */}
      <Modal
        isOpen={showGenerateModal}
        onClose={closeSecretModal}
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
                  onClick={() => {
                    navigator.clipboard.writeText(createdSecret);
                    setCopiedSecret(true);
                    setTimeout(() => setCopiedSecret(false), 2000);
                  }}
                  className="ml-2 p-1.5 rounded bg-white/10 hover:bg-white/20 text-white shrink-0"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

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
              <label className="label">Key Name *</label>
              <input
                type="text"
                placeholder="e.g. Production Mobile App, CI/CD Deployment Key"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                className="input"
                required
                autoFocus
              />
            </div>

            {keyEnvironments.length > 0 && (
              <label className="block">Environment
                <select className="input" value={keyEnvironmentId} onChange={(event) => setKeyEnvironmentId(event.target.value)}>
                  <option value="">Project-wide</option>
                  {keyEnvironments.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            )}
            <div>
              <label className="label">Expiration</label>
              <select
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
            {canManage && selectedKeyDetails.status === "ARCHIVED" && <button type="button" className="btn-secondary" disabled={detailsPending} onClick={confirmDeleteKey}>Delete archived key</button>}
          </form>
        )}
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmModal
        isOpen={confirmState.isOpen}
        onClose={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmState.action}
        title={confirmState.title}
        description={confirmState.description}
        confirmText={confirmState.confirmText}
        loading={confirmState.loading}
      />
    </div>
  );
}
