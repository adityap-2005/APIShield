import { Link, matchPath, useParams, useLocation } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import ProfileDropdown from "./ProfileDropdown";
import "./sidebar.css";
import BrandLogo, { BrandSymbol } from "./BrandLogo";
import {
  LayoutDashboard,
  FolderKanban,
  Blocks,
  Server,
  KeyRound,
  Activity,
  BarChart3,
  FileText,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";

export default function Sidebar({
  isOverview,
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  setIsMobileOpen
}) {
  const { activeOrg, organizations } = useOrg();
  const params = useParams();
  const location = useLocation();

  const orgId = params.organizationId || activeOrg?._id || organizations[0]?._id;

  // Build target link based on whether an org is available
  const getHref = (path) => (orgId ? `/org/${orgId}${path}` : path);

  const mainItems = [
    { to: orgId ? `/org/${orgId}` : "/overview", label: "Overview", icon: LayoutDashboard, exact: true },
    { to: getHref("/projects"), label: "Projects", icon: FolderKanban },
    { to: getHref("/integrations"), label: "Integrations", icon: Blocks },
    {
      to: getHref("/upstream-apis"),
      label: "Upstream APIs",
      icon: Server,
      isActive: (loc) =>
        loc.pathname.includes("/upstream-apis") ||
        loc.pathname.includes("/test-api"),
    },
    { to: getHref("/api-keys"), label: "API Keys", icon: KeyRound },
  ];

  const monitoringItems = [
    { to: getHref("/usage"), label: "Usage", icon: Activity },
    { to: getHref("/analytics"), label: "Analytics", icon: BarChart3 },
    { to: getHref("/audit-logs"), label: "Audit Logs", icon: FileText },
  ];

  const organizationItems = [
    { to: getHref("/settings"), label: "Settings", icon: Settings },
  ];

  const collapsed = isCollapsed && !isMobileOpen;

  const renderNavItem = (item) => {
    const Icon = item.icon;
    const active = (item.label === "Overview" && isOverview)
      || (item.isActive?.(location) ?? Boolean(matchPath({ path: item.to, end: item.exact ?? false }, location.pathname)));

    return (
      <Link
        key={item.label}
        to={item.to}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        title={collapsed ? item.label : undefined}
        onClick={() => isMobileOpen && setIsMobileOpen(false)}
        className={`workspace-sidebar-link${active ? " is-active" : ""}`}
      >
        <Icon className="shrink-0" aria-hidden="true" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const sidebarContent = (
    <div className={`workspace-sidebar${collapsed ? " is-collapsed" : ""}`}>
      {/* Brand Header */}
      <div className="workspace-sidebar-brand">
        {isCollapsed && !isMobileOpen ? (
          <button
            onClick={() => setIsCollapsed(false)}
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 relative group hover:bg-white/5 transition-colors"
            aria-label="Expand sidebar"
          >
            <BrandSymbol className="w-6 h-6 group-hover:opacity-0 transition-opacity" />
            <PanelLeftOpen className="w-4 h-4 text-emerald-400 absolute opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        ) : (
          <>
            <BrandLogo size="lg" to="/" />

            <div className="workspace-sidebar-controls">
              <button
                onClick={() => setIsCollapsed(true)}
                className="hidden lg:flex p-1 text-gray-400 hover:text-white rounded"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>

              {isMobileOpen && (
                <button
                  onClick={() => setIsMobileOpen(false)}
                  className="p-1 text-gray-400 hover:text-white rounded lg:hidden"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <nav aria-label="Workspace" className="workspace-sidebar-nav">
        <div className="workspace-sidebar-group">{mainItems.map(renderNavItem)}</div>
        <div className="workspace-sidebar-group">
          {!collapsed && <p>Monitoring</p>}
          {monitoringItems.map(renderNavItem)}
        </div>
        <div className="workspace-sidebar-group">
          {!collapsed && <p>Organization</p>}
          {organizationItems.map(renderNavItem)}
        </div>
      </nav>
      {!collapsed && (
        <div className="workspace-sidebar-profile"><ProfileDropdown placement="sidebar" /></div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Permanent Static Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${isCollapsed ? "w-16" : "w-[274px]"
          } h-screen`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileOpen(false)}
          />
          <div className="relative w-[274px] max-w-[90vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
