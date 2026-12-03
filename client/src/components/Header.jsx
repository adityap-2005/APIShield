/**
 * Header.jsx
 *
 * Top context navbar:
 * Organization [▼] / Project [▼] / Integration [▼]
 *
 * Route-based visibility:
 * - Overview, Usage, Analytics, Audit Logs, Settings: Organization only
 * - Projects, Project Overview, Integrations, Members, API Keys: Organization + Project
 * - Upstream APIs, Test API: Organization + Project + Integration
 */

import { useLocation } from "react-router-dom";
import OrgSelector from "./OrgSelector";
import ProjectSelector from "./ProjectSelector";
import IntegrationSelector from "./IntegrationSelector";
import ProfileDropdown from "./ProfileDropdown";
import { Menu } from "lucide-react";

function getContextVisibility(pathname) {
  // Normalize pathname by stripping `/org/:organizationId` prefix if present
  const cleanPath = pathname.replace(/^\/org\/[^/]+/, "");

  let showProject = false;
  let showIntegration = false;

  // Upstream APIs / Test API: Org + Project + Integration
  if (
    cleanPath.startsWith("/upstream-apis") ||
    cleanPath.startsWith("/test-api")
  ) {
    showProject = true;
    showIntegration = true;
  }
  // API Keys: Org + Project only
  else if (cleanPath.startsWith("/api-keys")) {
    showProject = true;
    showIntegration = false;
  }
  // Projects list: Org only (navbar selector is redundant on projects page)
  else if (cleanPath === "/projects" || cleanPath === "/projects/") {
    showProject = false;
    showIntegration = false;
  }
  // Project detail, Integrations, Members, Invitations: Org + Project
  else if (
    cleanPath.startsWith("/projects/") ||
    cleanPath.startsWith("/integrations") ||
    cleanPath.startsWith("/members") ||
    cleanPath.startsWith("/invitations")
  ) {
    showProject = true;
    showIntegration = false;
  }
  // Overview, Usage, Analytics, Audit Logs, Settings: Org only
  else {
    showProject = false;
    showIntegration = false;
  }

  return { showProject, showIntegration };
}

export default function Header({ onMobileMenuToggle, isOverview }) {
  const location = useLocation();
  const { showProject: showRouteProject, showIntegration } = getContextVisibility(location.pathname);
  const showProject = showRouteProject || isOverview;

  return (
    <header className="workspace-header h-14 bg-[#0a0d14] border-b border-white/10 px-3 sm:px-5 flex items-center justify-between shrink-0 sticky top-0 z-30 select-none">
      {/* Left Area: Mobile Hamburger + Context Bar */}
      <div className="flex flex-1 items-center gap-1 sm:gap-1.5 py-1 min-w-0">
        {/* Mobile Hamburger Toggle */}
        <button
          onClick={onMobileMenuToggle}
          className="workspace-mobile-menu p-1.5 rounded-md border border-white/10 bg-[#0e131f] text-gray-400 hover:text-white hover:border-white/20 lg:hidden transition-colors shrink-0 mr-1"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Organization Selector (Always visible) */}
        <div className="min-w-0">
          <OrgSelector compactOnMobile={showProject} />
        </div>

        {/* Project Selector */}
        {showProject && (
          <>
            <span className="text-white/20 font-light text-sm select-none px-0.5 shrink-0">/</span>
            <div className="min-w-0 flex-1 sm:flex-none">
              <ProjectSelector />
            </div>
          </>
        )}

        {/* Integration Selector */}
        {showIntegration && (
          <>
            <span className="text-white/20 font-light text-sm select-none px-0.5 shrink-0">/</span>
            <div className="min-w-0">
              <IntegrationSelector />
            </div>
          </>
        )}
      </div>

      <div className="flex shrink-0 ml-2">
        <ProfileDropdown placement="header" />
      </div>
    </header>
  );
}
