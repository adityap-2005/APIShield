import { useState, useEffect } from "react";
import { Outlet, useLocation, useParams } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { useOrg } from "../context/OrgContext";
import LoadingSpinner from "./LoadingSpinner";
import CreateOrgModal from "./CreateOrgModal";
import { Building2, Plus } from "lucide-react";

export default function Layout() {
  const { fetchOrganizations, isLoading, error, activeOrg, organizations, switchOrg, activeProject, projects, switchProject } = useOrg();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showCreateOrgModal, setShowCreateOrgModal] = useState(false);
  const { organizationId, projectId } = useParams();
  const { pathname, search } = useLocation();
  const requestedProjectId = projectId || new URLSearchParams(search).get("projectId");
  const personalRoute = ["/dashboard", "/invitations", "/profile", "/settings/personal"].includes(pathname);
  const isOverview = /^\/org\/[^/]+(?:\/overview)?\/?$/.test(pathname) || pathname === "/overview";

  const targetOrg = organizations.find((org) => org._id === organizationId);

  useEffect(() => {
    fetchOrganizations();
  }, []);

  // Synchronize activeOrg if route includes organizationId
  useEffect(() => {
    if (organizationId && organizations.length > 0) {
      const targetOrg = organizations.find((o) => o._id === organizationId);
      if (targetOrg && activeOrg?._id !== organizationId) {
        switchOrg(targetOrg);
      }
    }
  }, [organizationId, organizations]);

  useEffect(() => {
    if (!requestedProjectId || (organizationId && activeOrg?._id !== organizationId)) return;
    const project = projects.find((item) => item._id === requestedProjectId);
    if (project && project._id !== activeProject?._id) switchProject(project);
  }, [requestedProjectId, organizationId, activeOrg?._id, activeProject?._id, projects, switchProject]);

  if (isLoading) {
    return (
      <div className="h-screen bg-shield-bg flex items-center justify-center">
        <LoadingSpinner message="Loading workspace..." />
      </div>
    );
  }

  return (
    <div className={`workspace-shell flex h-screen overflow-hidden bg-shield-bg text-white font-sans antialiased selection:bg-emerald-600/30 selection:text-emerald-300 ${isOverview ? "overview-shell" : ""}`}>
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-emerald-300 focus:px-4 focus:py-2 focus:text-black">
        Skip to workspace content
      </a>
      {/* Navigation Sidebar: Pinned 100vh full-height fixed sidebar */}
      <Sidebar
        isOverview={isOverview}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />

      {/* Main Content Area: Header pinned at top, main scrolls independently */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Header isOverview={isOverview} onMobileMenuToggle={() => setIsMobileOpen(!isMobileOpen)} />

        <main id="workspace-content" tabIndex={-1} className="flex-1 overflow-y-auto w-full mx-auto p-4 sm:p-6 lg:p-8">
          {/* Zero Organization view prompt */}
          {error ? (
            <p role="alert">{error} <button className="btn-secondary" onClick={fetchOrganizations}>Retry</button></p>
          ) : organizationId && !targetOrg ? (
            <p role="alert">This workspace is unavailable.</p>
          ) : organizationId && activeOrg?._id !== organizationId ? (
            <LoadingSpinner message="Switching workspace…" />
          ) : organizations.length === 0 && !personalRoute ? (
            <div className="max-w-md mx-auto my-16 text-center card bg-bg-shield-surface border border-white/10 p-8 rounded-xl">
              <div className="w-12 h-12 rounded-xl bg-emerald-950/60 border border-emerald-800/40 flex items-center justify-center mx-auto mb-4 text-emerald-400">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-white mb-2">No Organizations Found</h2>
              <p className="text-xs text-gray-400 mb-6 leading-relaxed">
                You don't belong to any organization yet. Create your first organization to begin managing your API keys, projects, and gateway security.
              </p>
              <button
                onClick={() => setShowCreateOrgModal(true)}
                className="btn-primary text-xs w-full justify-center"
              >
                <Plus className="w-4 h-4" />
                Create Organization
              </button>
            </div>
          ) : (
            <Outlet key={personalRoute ? "personal" : activeOrg?._id} />
          )}
        </main>
      </div>

      {/* Modal to create organization */}
      <CreateOrgModal isOpen={showCreateOrgModal} onClose={() => setShowCreateOrgModal(false)} />
    </div>
  );
}
