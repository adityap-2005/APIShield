import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useOrg } from "../context/OrgContext";
import projectsApi from "../api/projects";
import integrationsApi from "../api/integrations";
import apiKeysApi from "../api/apiKeys";
import auditLogsApi from "../api/auditLogs";
import analyticsApi from "../api/analytics";

import LoadingSpinner from "../components/LoadingSpinner";
import ErrorMessage from "../components/ErrorMessage";
import EmptyState from "../components/EmptyState";
import {
  canManageApiKeys,
  canManageIntegrations,
} from "../utils/permissions";

import {
  KeyRound,
  Activity,
  ArrowRight,
  Blocks,
  TrendingUp,
} from "lucide-react";

export default function OrgDashboardPage() {
  const { organizationId } = useParams();
  const { activeOrg, activeProject } = useOrg();

  const targetOrgId = organizationId || activeOrg?._id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(activeProject?._id || "");
  const [integrations, setIntegrations] = useState([]);
  const [apiKeys, setApiKeys] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [upstreamApis, setUpstreamApis] = useState([]);

  const loadDashboardData = async () => {
    if (!targetOrgId) return;
    try {
      setLoading(true);
      setError("");

      const [projectsRes, logsRes] = await Promise.all([
        projectsApi.getAll(targetOrgId).catch(() => ({ data: { data: [] } })),
        auditLogsApi.getAll(targetOrgId, 1, 6).catch(() => ({ data: { data: { logs: [] } } })),
      ]);

      const projectList = projectsRes.data?.data || [];
      setProjects(projectList);
      setRecentLogs(logsRes.data?.data?.logs || []);

      const initialProjectId = projectList.find((project) => project._id === activeProject?._id)?._id || projectList[0]?._id || "";
      setSelectedProjectId(initialProjectId);

      if (initialProjectId) {
        const [integrationsRes, keysRes] = await Promise.all([
          integrationsApi.getAll(targetOrgId, initialProjectId)
            .catch(() => ({ data: { data: [] } })),
          apiKeysApi.getAll(targetOrgId, initialProjectId)
            .catch(() => ({ data: { data: [] } })),
        ]);

        const integrationList = integrationsRes.data?.data || [];

        setIntegrations(integrationList);
        setApiKeys(keysRes.data?.data || []);

        setUpstreamApis(
          integrationList.flatMap((integration) =>
            (integration.upstreamApis || []).map((api) => ({
              ...api,
              integrationId: integration._id,
              integrationName: integration.name,
            }))
          )
        );
      }

      try {
        const analyticsRes = await analyticsApi.getAnalytics(targetOrgId);
        setAnalyticsData(analyticsRes.data?.data || null);
      } catch {
        setAnalyticsData(null);
      }
    } catch {
      setError("Failed to load workspace overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [targetOrgId, activeProject?._id]);

  if (!targetOrgId) {
    return <EmptyState message="No organization selected." />;
  }

  if (loading) {
    return <LoadingSpinner message="Loading workspace overview..." />;
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={loadDashboardData} />;
  }

  const activeKeysCount = apiKeys.filter((k) => k.status === "ACTIVE" && (!k.expiresAt || new Date(k.expiresAt) > new Date())).length;
  const overview = analyticsData?.overview;
  const totalRequestsFormatted = overview ? overview.totalRequests.toLocaleString() : "—";
  const failedRequestRate = overview?.totalRequests
    ? `${(100 * overview.failedRequests / overview.totalRequests).toFixed(1)}%`
    : "—";
  const integrationsCount = integrations.length;

  const project = projects.find((item) => item._id === selectedProjectId);
  const projectScope = project ? `?projectId=${encodeURIComponent(project._id)}` : "";
  const workspacePath = `/org/${targetOrgId}`;
  let nextAction = { to: `${workspacePath}/analytics`, label: "View analytics" };
  if (!project) {
    nextAction = { to: `${workspacePath}/projects`, label: "Open projects" };
  } else if (!integrationsCount && canManageIntegrations(activeOrg, project)) {
    nextAction = { to: `${workspacePath}/integrations${projectScope}&action=create`, label: "Add integration" };
  } else if (!upstreamApis.length && canManageIntegrations(activeOrg, project)) {
    nextAction = { to: `${workspacePath}/upstream-apis${projectScope}`, label: "Configure upstream API" };
  } else if (!activeKeysCount) {
    nextAction = { to: `${workspacePath}/api-keys${projectScope}`, label: "Open project API keys" };
  } else if (upstreamApis.length) {
    nextAction = { to: `${workspacePath}/test-api${projectScope}`, label: "Test gateway request" };
  }

  const displayActivities = recentLogs.map((log) => ({
    id: log._id,
    title: log.action || "Activity",
    time: new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    desc: log.metadata?.keyName || log.target || "",
    type: log.action?.includes("key") ? "key" : "gateway",
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight text-white sm:text-3xl">{activeOrg?.name || "Organization overview"}</h1>
          <p className="mt-1 text-sm text-gray-300">
            {project ? <>Current project <strong className="font-medium text-white">{project.name}</strong></> : "Set up a project to route your first gateway request."}
          </p>
        </div>
        <Link to={nextAction.to} className="btn-primary w-fit shrink-0">
          {nextAction.label}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Requests */}
        <div className="bg-[#0e131f] border border-white/10 rounded-xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-gray-400 uppercase tracking-wider">
              TOTAL REQUESTS
            </span>
            {overview?.totalRequests ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <TrendingUp className="w-3 h-3" />
                <span>Recorded requests</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                <span>No data</span>
              </span>
            )}
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-white tracking-tight">
              {totalRequestsFormatted}
            </span>
          </div>
          <p className="text-xs text-gray-300 mt-1">Last 90 days · organization</p>
        </div>

        {/* Metric 2: Active API Keys */}
        <div className="bg-[#0e131f] border border-white/10 rounded-xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-gray-400 uppercase tracking-wider">
              ACTIVE API KEYS
            </span>
            {activeKeysCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Active</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                <span>No keys yet</span>
              </span>
            )}
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-white tracking-tight">
              {activeKeysCount}
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mt-1 font-mono">Active project keys</p>
        </div>

        {/* Metric 3: Integrations */}
        <div className="bg-[#0e131f] border border-white/10 rounded-xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-gray-400 uppercase tracking-wider">
              INTEGRATIONS
            </span>
            {integrationsCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
                <Blocks className="w-3 h-3" />
                <span>Ready</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                <span>None yet</span>
              </span>
            )}
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-white tracking-tight">
              {integrationsCount}
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mt-1 font-mono">Configured providers</p>
        </div>

        {/* Metric 4: Error Rate */}
        <div className="bg-[#0e131f] border border-white/10 rounded-xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-gray-400 uppercase tracking-wider">
              NON-2XX RESPONSES
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
              <span>{overview?.totalRequests ? "Last 90 days" : "No traffic data"}</span>
            </span>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-gray-500 tracking-tight">
              {failedRequestRate}
            </span>
          </div>
          <p className="text-[11px] text-gray-500 mt-1 font-mono">
            {overview?.totalRequests ? `Average response time ${overview.averageResponseTime} ms` : "Requires recorded requests"}
          </p>
        </div>
      </div>

      <section className="bg-[#0e131f] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">Recent Activity</h2>
              <p className="text-xs text-gray-300">Recent changes recorded in the audit log</p>
            </div>
            <Link
              to={`/org/${targetOrgId}/audit-logs`}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
            >
              <span>View Audit Logs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {displayActivities.length === 0 ? (
              <EmptyState message="No activity yet. Actions will appear here as your team uses the gateway." />
            ) : (
              displayActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#090d16] border border-white/5 hover:border-white/10 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      {act.type === "key" ? (
                        <KeyRound className="w-4 h-4" />
                      ) : (
                        <Activity className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{act.title}</p>
                      <p className="text-[11px] text-gray-400 font-mono truncate">{act.desc}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-gray-500 font-mono shrink-0 ml-3">
                    {act.time}
                  </span>
                </div>
              ))
            )}
          </div>
      </section>
    </div>
  );
}
