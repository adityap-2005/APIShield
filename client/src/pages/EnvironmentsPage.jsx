import { useEffect, useState } from "react";
import { useOrg } from "../context/OrgContext";
import integrationsApi from "../api/integrations";
import { canManageIntegrations } from "../utils/permissions";

const names = ["PRODUCTION", "STAGING", "DEVELOPMENT", "TEST"];

export default function EnvironmentsPage() {
  const {
    activeOrg, activeProject, activeIntegration, integrations, switchIntegration
  } = useOrg();
  const orgId = activeOrg?._id;
  const projectId = activeProject?._id;
  const integrationId = activeIntegration?._id;
  const scope = JSON.stringify([orgId, projectId, integrationId]);
  const canManage = canManageIntegrations(activeOrg, activeProject);
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!orgId || !projectId || !integrationId) return;
    let current = true;
    integrationsApi.getEnvironments(orgId, projectId, integrationId)
      .then(({ data }) => {
        if (current) setResult({ scope, rows: data.data });
      })
      .catch((error) => {
        if (current) setResult({ scope, error: error.response?.data?.message || "Could not load environments." });
      });
    return () => { current = false; };
  }, [orgId, projectId, integrationId, scope, version]);

  const rows = result?.scope === scope ? result.rows : null;
  const error = result?.scope === scope ? result.error : null;
  const available = names.filter((name) => !rows?.some((row) => row.name === name));

  async function save(action) {
    setPending(true);
    try {
      await action();
      setVersion((value) => value + 1);
    } catch (error) {
      setResult({ scope, rows, error: error.response?.data?.message || "Could not save environment." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Environments</h1>
      <label className="block max-w-sm">Integration
        <select className="input" value={integrationId || ""} onChange={(event) => switchIntegration(integrations.find((item) => item._id === event.target.value))}>
          <option value="">Select an integration</option>
          {integrations.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {integrationId && !rows && !error && <p>Loading environments…</p>}
      {rows?.length === 0 && <p>No environments configured.</p>}
      {rows?.map((row) => (
        <div key={row._id} className="flex items-center gap-4">
          <span>{row.name}</span><span>{row.status}</span>
          {canManage && <button className="btn-secondary" disabled={pending} onClick={() => save(() =>
            integrationsApi.updateEnvironment(orgId, projectId, integrationId, row._id, { status: row.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })
          )}>{row.status === "ACTIVE" ? "Disable" : "Enable"}</button>}
        </div>
      ))}
      {canManage && rows && available.length > 0 && (
        <form className="flex items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name");
          save(() => integrationsApi.createEnvironment(orgId, projectId, integrationId, name));
        }}>
          <label>New environment<select name="name" className="input">{available.map((name) => <option key={name}>{name}</option>)}</select></label>
          <button className="btn-primary" disabled={pending}>Create environment</button>
        </form>
      )}
    </section>
  );
}
