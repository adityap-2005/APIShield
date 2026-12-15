import "./console-detail.css";
import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import organizationsApi from "../api/organizations";
import EmptyState from "../components/EmptyState";
import ConfirmModal from "../components/ConfirmModal";
import { canManageOrg, canDeleteOrg } from "../utils/permissions";
import {
  Trash2,
  Check,
  AlertCircle,
  AlertTriangle,
  Save,
  Shield,
} from "lucide-react";

export default function SettingsPage() {
  const { organizationId } = useParams();
  const { activeOrg, organizations, updateOrg, removeOrg } = useOrg();
  const navigate = useNavigate();

  const currentOrg = organizationId ? organizations.find((o) => o._id === organizationId) : activeOrg;
  const targetOrgId = currentOrg?._id;
  const canManage = canManageOrg(currentOrg);
  const canDelete = canDeleteOrg(currentOrg);

  // Form State
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [website, setWebsite] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Delete State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (currentOrg) {
      setName(currentOrg.name || "");
      setSlug(currentOrg.slug || "");
      setDescription(currentOrg.description || "");
      setWebsite(currentOrg.website || "");
    }
  }, [currentOrg]);

  if (!currentOrg) {
    return <EmptyState message="No active organization selected." />;
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError("");
    setSaveSuccess(false);

    if (!name.trim()) {
      setSaveError("Organization name is required.");
      return;
    }

    try {
      setIsSaving(true);
      const res = await organizationsApi.update(targetOrgId, {
        name: name.trim(),
        description: description.trim(),
        website: website.trim(),
      });

      const updated = res.data?.data || {
        ...currentOrg,
        name: name.trim(),
        description: description.trim(),
        website: website.trim(),
      };
      updateOrg(updated);

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Failed to update organization settings.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteOrg = async () => {
    try {
      setIsDeleting(true);
      setDeleteError("");
      await organizationsApi.delete(targetOrgId);
      removeOrg(targetOrgId);
      setIsDeleteModalOpen(false);
      navigate("/dashboard");
    } catch (err) {
      setDeleteError(err.response?.data?.message || "Failed to delete organization.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="console-detail">
      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 console-detail-header">
        <div>
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-gray-400 font-mono mb-2">
            <Link to="/" className="text-gray-400 hover:text-white transition-colors">
              APIShield
            </Link>
            <span className="text-gray-600">/</span>
            <span className="text-emerald-400 font-medium">Settings</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Organization settings
          </h1>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Manage your organization profile and member access.
          </p>
        </div>
      </div>

      <Link className="btn-secondary inline-flex" to={`/org/${targetOrgId}/members`}>Members &amp; Access</Link>

        <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
          {!canManage && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300 text-xs flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0 text-amber-400" />
              <span>View-only mode: Only the organization owner can modify organization settings or delete this workspace.</span>
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span role="status">Organization settings saved.</span>
            </div>
          )}

          {saveError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span role="alert">{saveError}</span>
            </div>
          )}

          <div className="console-detail-panel p-5 shadow-xl space-y-4">
            <h2 className="text-sm font-bold text-white tracking-tight border-b border-white/10 pb-3">
              Organization Profile
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-page-organization-name" className="text-xs font-medium text-gray-300 block mb-1">
                  Organization Name
                </label>
                <input id="settings-page-organization-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canManage}
                  className={`w-full console-detail-inset text-gray-200 text-xs border border-white/10 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 ${!canManage ? "opacity-75 cursor-not-allowed" : ""}`}
                />
              </div>

              <div>
                <label htmlFor="settings-page-organization-slug" className="text-xs font-medium text-gray-300 block mb-1">
                  Organization Slug
                </label>
                <input id="settings-page-organization-slug"
                  type="text"
                  value={slug || "—"}
                  disabled
                  className="w-full console-detail-inset text-gray-500 text-xs font-mono border border-white/10 rounded-lg px-3 py-2 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label htmlFor="settings-page-description" className="text-xs font-medium text-gray-300 block mb-1">
                Description
              </label>
              <textarea id="settings-page-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter workspace description..."
                disabled={!canManage}
                className={`w-full console-detail-inset text-gray-200 text-xs border border-white/10 rounded-lg p-3 focus:outline-none focus:border-emerald-500 ${!canManage ? "opacity-75 cursor-not-allowed" : ""}`}
              />
            </div>

            <div>
              <label htmlFor="settings-page-website-url" className="text-xs font-medium text-gray-300 block mb-1">
                Website URL
              </label>
              <input id="settings-page-website-url"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                disabled={!canManage}
                className={`w-full console-detail-inset text-gray-200 text-xs font-mono border border-white/10 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 ${!canManage ? "opacity-75 cursor-not-allowed" : ""}`}
              />
            </div>
          </div>

          {canManage && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary font-semibold text-xs px-5 py-2.5 rounded-lg flex items-center gap-2 shadow-lg shadow-emerald-950/40 transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? "Saving Changes..." : "Save Changes"}</span>
              </button>
            </div>
          )}

          {/* ── DANGER ZONE ─────────────────────────────────────────────────── */}
          {canDelete && (
            <div className="console-detail-panel console-detail-danger p-5 shadow-xl space-y-3">
              <h2 className="text-sm font-bold text-rose-400 tracking-tight flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Danger Zone</span>
              </h2>
              <p className="text-xs text-gray-400">
                Permanently delete this organization. This action cannot be undone.
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(true)}
                  className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 font-semibold text-xs px-4 py-2 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Organization</span>
                </button>
              </div>
            </div>
          )}
        </form>

      {/* Delete Confirmation Modal */}
      {deleteError && <p role="alert">{deleteError}</p>}
      {isDeleteModalOpen && (
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDeleteOrg}
          title="Delete Organization"
          description={deleteError || `Are you sure you want to delete ${currentOrg.name}? This action cannot be undone.`}
          confirmText="Yes, delete organization"
          variant="danger"
          loading={isDeleting}
        />
      )}
    </div>
  );
}
