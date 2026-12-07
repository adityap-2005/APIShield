import { useEffect, useState } from "react";
import integrationsApi from "../../api/integrations";
import apiKeysApi from "../../api/apiKeys";
import projectsApi from "../../api/projects";

const rows = (result) => result.status === "fulfilled" && Array.isArray(result.value.data?.data) ? result.value.data.data : null;

export function useProjectResources(orgId, projectIds, includeMembers = false) {
  const scope = JSON.stringify([orgId, [...projectIds].sort(), includeMembers]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const [organizationId, ids, withMembers] = JSON.parse(scope);
    if (!organizationId || !ids.length) return;
    let current = true;
    async function load() {
      const entries = [];
      for (let index = 0; current && index < ids.length; index += 4) {
        entries.push(...await Promise.all(ids.slice(index, index + 4).map(async (id) => {
          const [integrations, keys, members] = await Promise.allSettled([
            integrationsApi.getAll(organizationId, id),
            apiKeysApi.getAll(organizationId, id),
            ...(withMembers ? [projectsApi.getMembers(organizationId, id)] : []),
          ]);
          const configured = rows(integrations);
          const projectKeys = rows(keys);
          return [id, {
            integrations: configured?.length,
            upstreams: configured?.reduce((sum, item) => sum + (item.upstreamApis?.length ?? 0), 0),
            keys: projectKeys?.length,
            activeKeys: projectKeys?.filter((key) => key.status === "ACTIVE" &&
              (!key.expiresAt || Date.parse(key.expiresAt) > Date.now())).length,
            members: members && rows(members)?.map((member) => member.membershipId || member.user?.id || member.user?._id),
          }];
        })));
      }
      if (current) setResult({ scope, entries: Object.fromEntries(entries) });
    }
    load();
    return () => { current = false; };
  }, [scope]);

  return result?.scope === scope ? result.entries : {};
}
