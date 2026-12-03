import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Activity, ArrowRight, Building2, CalendarDays, ChevronDown, Code2, Ellipsis, Folder, KeyRound } from "lucide-react";
import { useOrg } from "../context/OrgContext";
import { useAuth } from "../context/AuthContext";
import { useAnalyticsReport } from "../utils/useAnalyticsReport";
import { canViewApiKeys } from "../utils/permissions";
import auditLogsApi from "../api/auditLogs";
import apiKeysApi from "../api/apiKeys";
import integrationsApi from "../api/integrations";
import "./org-overview.css";

const day = 86400000;
const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const dateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const formatDay = (time) => new Date(time).toISOString().slice(0, 10);


function useOverviewResource(scope, load) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!scope) return;
    let current = true;
    load(scope).then((value) => {
      if (current) setResult({ scope, revision, value });
    }).catch(() => {
      if (current) setResult({ scope, revision, error: true });
    });
    return () => { current = false; };
  }, [scope, load, revision]);

  const state = result?.scope === scope && result.revision === revision ? result : null;
  return { ...state, loading: Boolean(scope && !state), retry: () => setRevision((value) => value + 1) };
}

async function loadProjectKeys(scope) {
  const [orgId, projectId] = scope.split("/");
  const { data } = await apiKeysApi.getAll(orgId, projectId);
  return (data?.data ?? []).filter((key) =>
    key.status === "ACTIVE" && (!key.expiresAt || Date.parse(key.expiresAt) > Date.now())).length;
}

async function loadOtherIntegrations(scope) {
  const [orgId, projectIds] = JSON.parse(scope);
  const entries = [];
  for (let offset = 0; offset < projectIds.length; offset += 4) {
    const batch = await Promise.allSettled(projectIds.slice(offset, offset + 4).map(async (projectId) => {
      const { data } = await integrationsApi.getAll(orgId, projectId);
      return [projectId, data?.data ?? []];
    }));
    entries.push(...batch);
  }
  return {
    entries: entries.filter((item) => item.status === "fulfilled").map((item) => item.value),
    partial: entries.some((item) => item.status === "rejected"),
  };
}

async function loadActivity(orgId) {
  const { data } = await auditLogsApi.getAll(orgId, 1, 6);
  return data?.data?.logs ?? [];
}

function SectionState({ loading, error, retry, pending, empty }) {
  return (
    <div className="overview-message" role="status">
      {loading ? <><span className="overview-skeleton" aria-hidden="true" /><span className="sr-only">{pending}</span></>
        : error ? <>{error}{retry && <> <button type="button" onClick={retry}>Retry</button></>}</>
        : empty}
    </div>
  );
}

function upstreamAddress(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin + url.pathname : "—";
  } catch {
    return "—";
  }
}

function actionLabel(action) {
  const text = String(action || "Activity recorded").toLowerCase().replace(/[_ -]+/g, " ").replace(/\bapi\b/g, "API");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function UsageChart({ report, start, days }) {
  const gradient = useId();
  const counts = new Map((report.analytics?.requestsOverTime ?? []).map(({ date, requests }) => [date, requests]));
  const values = Array.from({ length: days }, (_, index) => {
    const time = start + index * day;
    return { label: dateLabel.format(time), requests: counts.get(formatDay(time)) ?? 0 };
  });
  const step = Math.max(1, Math.ceil(Math.max(...values.map(({ requests }) => requests)) / 5));
  const x = (index) => 56 + index * 646 / (days - 1);
  const y = (requests) => 154 - requests * 132 / (step * 5);
  const curve = values.reduce((path, { requests }, index) => {
    if (index === 0) return `M ${x(0)} ${y(requests)}`;
    const middle = (x(index - 1) + x(index)) / 2;
    return `${path} C ${middle} ${y(values[index - 1].requests)} ${middle} ${y(requests)} ${x(index)} ${y(requests)}`;
  }, "");

  return (
    <section className="overview-card overview-chart">
      <h2>API Usage</h2>
      <p>Total requests over time</p>
      {!report.analytics?.overview?.totalRequests ? (
        <SectionState loading={report.loading} error={report.error ? "Request analytics unavailable." : undefined} retry={report.retry} pending="Loading request history…" empty="No requests recorded in this period." />
      ) : (
        <svg viewBox="0 0 724 185" role="img" aria-label={values.map(({ label, requests }) => `${label}: ${requests} requests`).join(", ")}>
          <defs>
            <linearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop stopColor="var(--landing-accent)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--landing-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {Array.from({ length: 6 }, (_, index) => (
            <g key={index}>
              <line x1="40" x2="704" y1={y(index * step)} y2={y(index * step)} stroke="var(--landing-border)" />
              <text x="30" y={y(index * step) + 4} textAnchor="end">{compact.format(index * step)}</text>
            </g>
          ))}
          <path d={`${curve} L 702 154 H 56 Z`} fill={`url(#${gradient})`} />
          <path d={curve} stroke="var(--landing-accent)" strokeWidth="2.3" fill="none" strokeLinejoin="round" />
          {values.map(({ label, requests }, index) => (days === 7 || index % Math.ceil(days / 6) === 0 || index === days - 1) && (
            <g key={label}>
              <circle cx={x(index)} cy={y(requests)} r="3.6" fill="#f2fff9" stroke="var(--landing-accent)"><title>{label}: {requests.toLocaleString()} requests</title></circle>
              <text x={x(index)} y="177" textAnchor="middle">{label}</text>
            </g>
          ))}
        </svg>
      )}
    </section>
  );
}

function percentage(count, total) {
  const share = 100 * count / total;
  return share > 0 && share < 0.1 ? "<0.1%" : `${share.toFixed(1)}%`;
}

function RequestSummary({ report }) {
  const { analytics } = report;
  const total = analytics?.overview?.totalRequests ?? 0;
  const statuses = analytics?.requestsByStatusCode;
  const count = (start, end) => (statuses ?? []).reduce((sum, { statusCode, requests }) =>
    statusCode >= start && statusCode < end ? sum + requests : sum, 0);
  const success = analytics?.overview?.successfulRequests ?? count(200, 300);
  const client = count(400, 500);
  const server = count(500, 600);
  const categories = [
    { label: "Success", value: success, color: "var(--landing-accent)" },
    { label: "Client Error", value: client, color: "#849bac" },
    { label: "Server Error", value: server, color: "#68717d" },
  ];
  if (!statuses) {
    categories.splice(1, 2, { label: "Non-2xx", value: analytics?.overview?.failedRequests ?? 0, color: "#849bac" });
  }
  const unclassified = total - categories.reduce((sum, item) => sum + item.value, 0);
  if (unclassified > 0) categories.push({ label: "Other", value: unclassified, color: "#b5a279" });
  let position = 0;
  const stops = categories.map(({ color, value }) => {
    const end = position + (total ? 100 * value / total : 0);
    const stop = `${color} ${position}% ${end}%`;
    position = end;
    return stop;
  });

  return (
    <section className="overview-card">
      <h2>Request Summary</h2>
      {!analytics ? <SectionState loading={report.loading} error={report.error ? "Request summary unavailable." : undefined} pending="Loading request summary…" empty="No summary available." /> : (
      <div className="overview-summary">
        <div className="overview-ring" style={{ background: total ? `conic-gradient(${stops.join(",")})` : "var(--landing-border)" }}>
          <div><strong>{analytics ? compact.format(total) : "—"}</strong><span>Requests</span></div>
        </div>
        <ul>
          {categories.map(({ label, color, value }) => (
            <li key={label}>
              <i style={{ background: color }} aria-hidden="true" />
              <span>{label}{total > 0 && ` (${percentage(value, total)})`}</span>
              <span>{analytics ? value.toLocaleString() : "—"}</span>
            </li>
          ))}
        </ul>
      </div>
      )}
    </section>
  );
}

export default function OrgDashboardPage() {
  const { organizationId } = useParams();
  const { activeOrg, activeProject, projects, organizations, integrations, hierarchyStatus } = useOrg();
  const { user } = useAuth();
  const orgId = organizationId || activeOrg?._id;
  const project = activeOrg?._id === orgId ? activeProject : null;
  const [days, setDays] = useState(7);
  const end = Math.floor(Date.now() / day) * day;
  const start = end - (days - 1) * day;
  const report = useAnalyticsReport(orgId, { from: formatDay(start), to: formatDay(end) });
  const mayViewKeys = canViewApiKeys(project);
  const keys = useOverviewResource(mayViewKeys ? `${orgId}/${project._id}` : "", loadProjectKeys);
  const activity = useOverviewResource(orgId, loadActivity);
  const workspaceProjects = activeOrg?._id === orgId ? projects : [];
  const otherIds = workspaceProjects.map(({ _id }) => _id).filter((id) => id !== project?._id).sort();
  const otherIntegrations = useOverviewResource(otherIds.length ? JSON.stringify([orgId, otherIds]) : "", loadOtherIntegrations);
  const workspace = `/org/${orgId}`;
  const upstreamPath = `${workspace}/upstream-apis${project ? `?projectId=${encodeURIComponent(project._id)}` : ""}`;
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const totals = report.analytics?.overview;
  const integrationsReady = project && hierarchyStatus === "ready";
  const apisLoading = otherIntegrations.loading || Boolean(project && !["ready", "error"].includes(hierarchyStatus));
  const integrationsUnavailable = otherIntegrations.error || otherIntegrations.value?.partial || (project && hierarchyStatus === "error");
  const projectById = new Map(workspaceProjects.map((item) => [item._id, item]));
  const allIntegrations = [...(otherIntegrations.value?.entries ?? []), ...(integrationsReady ? [[project._id, integrations]] : [])];
  const apis = allIntegrations.flatMap(([projectId, items]) => items.flatMap((integration) =>
    (integration.upstreamApis ?? []).map((api) => ({ ...api, projectId, integrationId: integration._id }))))
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0, 5);
  // A full set is required to add requests across all HTTP methods for an upstream.
  const endpoints = report.analytics?.topEndpoints;
  const counts = Array.isArray(endpoints) && endpoints.length < 10 ? new Map() : null;
  if (counts) {
    for (const { upstreamApiId, requests } of endpoints) {
      if (upstreamApiId) counts.set(upstreamApiId, (counts.get(upstreamApiId) ?? 0) + requests);
    }
  }

  const stats = [
    [Code2, "API Access", totals ? compact.format(totals.totalRequests) : "—", "Total API requests", report.error ? "Analytics unavailable" : `Workspace · Last ${days} days`, report.loading],
    [KeyRound, "Credential Security", keys.value ?? "—", "Active API keys", keys.error ? "Key count unavailable" : project && !mayViewKeys ? "Project key count restricted" : project ? `Project · ${project.name}` : "No project selected", keys.loading],
    [Building2, "Multi-Tenancy", organizations.length, `${organizations.length === 1 ? "Organization" : "Organizations"} · ${workspaceProjects.length} ${workspaceProjects.length === 1 ? "project" : "projects"}`, "Projects in this workspace", false],
  ];

  return (
    <div className="org-overview">
      <div className="overview-heading">
        <div><h1>{greeting}{firstName && `, ${firstName}`} <span aria-hidden="true">👋</span></h1><p>Here's what's happening with your APIs today.</p></div>
        <label className="overview-range">
          <CalendarDays size={17} aria-hidden="true" />
          <span className="sr-only">Request date range (UTC)</span>
          <select value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {[7, 30, 90].map((range) => <option value={range} key={range}>Last {range} days</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>

      <div className="overview-stats">
        {stats.map(([Icon, title, value, description, scope, loading]) => (
          <section className="overview-card overview-stat" key={title} aria-busy={Boolean(loading)}>
            <span className="overview-icon"><Icon size={24} strokeWidth={1.7} aria-hidden="true" /></span>
            <div><h2>{title}</h2>{loading ? <span className="overview-skeleton" aria-hidden="true" /> : <strong>{value}</strong>}<p>{description}</p><small>{scope}</small></div>
          </section>
        ))}
      </div>

      <div className="overview-charts">
        <UsageChart report={report} start={start} days={days} />
        <RequestSummary report={report} />
      </div>

      <section className="overview-card">
        <div className="overview-section-heading">
          <div><h2>Recent APIs</h2><p>APIs configured under your organization</p></div>
          <Link className="overview-link" to={upstreamPath}>View All <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        {integrationsUnavailable && apis.length > 0 && <p className="overview-partial" role="status">Some project APIs are unavailable.</p>}
        {apis.length ? (
          <div className="overview-table" tabIndex={0} role="region" aria-label="Recent APIs">
            <table>
              <thead><tr><th>API Name</th><th>Project</th><th>Upstream</th>{counts && <th>Requests ({days}d)</th>}<th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {apis.map((api) => {
                  const active = api.status === "ACTIVE";
                  const address = upstreamAddress(api.baseUrl);
                  const apiProject = projectById.get(api.projectId);
                  const query = new URLSearchParams({ projectId: api.projectId, integrationId: api.integrationId, upstreamApiId: api._id });
                  return (
                    <tr key={api._id}>
                      <th scope="row"><span><Code2 size={18} aria-hidden="true" />{api.name}</span></th>
                      <td><Link to={`${workspace}/projects/${api.projectId}`}><Folder size={15} aria-hidden="true" />{apiProject?.name ?? "Project"}</Link></td>
                      <td className="overview-technical"><span title={address}>{address}</span></td>
                      {counts && <td>{(counts.get(api._id) ?? 0).toLocaleString()}</td>}
                      <td><span className={`overview-status${active ? " is-active" : ""}`}>{active ? "Active" : api.status ? "Disabled" : "Unknown"}</span></td>
                      <td className="overview-action-cell">
                        <details className="overview-row-actions" onKeyDown={(event) => {
                          if (event.key !== "Escape" || !event.currentTarget.open) return;
                          event.currentTarget.open = false;
                          event.currentTarget.querySelector("summary").focus();
                        }}>
                          <summary aria-label={`Actions for ${api.name}`}><Ellipsis size={18} aria-hidden="true" /></summary>
                          <div>
                            <Link to={`${workspace}/upstream-apis?projectId=${encodeURIComponent(api.projectId)}`}>View project APIs</Link>
                            {api.integrationId && <Link to={`${workspace}/test-api?${query}`}>Test API</Link>}
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <SectionState loading={apisLoading} error={integrationsUnavailable ? "Some project APIs are unavailable." : undefined} pending="Loading workspace APIs…" empty="No APIs configured in this workspace." />
        )}
      </section>

      <section className="overview-card">
        <div className="overview-section-heading">
          <div><h2>Recent Activity</h2><p>Changes recorded in your workspace audit log</p></div>
          <Link className="overview-link" to={`${workspace}/audit-logs`}>View Audit Logs <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        {activity.value?.length ? (
          <ul className="overview-activity">
            {activity.value.map((log) => {
              const Icon = log.action?.toLowerCase().includes("key") ? KeyRound : Activity;
              const date = new Date(log.createdAt);
              return (
                <li key={log._id}>
                  <Icon size={17} aria-hidden="true" />
                  <span>{actionLabel(log.action)}{log.entity?.name || log.entity?.type ? <small>{log.entity.name || actionLabel(log.entity.type)}</small> : null}</span>
                  {log.createdAt && Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>}
                </li>
              );
            })}
          </ul>
        ) : (
          <SectionState loading={activity.loading} error={activity.error ? "Audit activity unavailable." : undefined} retry={activity.retry} pending="Loading audit activity…" empty="No audit activity recorded yet." />
        )}
      </section>
    </div>
  );
}
