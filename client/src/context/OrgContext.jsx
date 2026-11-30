import { createContext, useContext, useState, useRef } from "react";
import organizationsApi from "../api/organizations";
import projectsApi from "../api/projects";
import integrationsApi from "../api/integrations";

const OrgContext = createContext(null);

export function OrgProvider({ children }) {
  const [organizations, setOrganizations] = useState([]);
  const [activeOrg, setActiveOrg] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);

  // Hierarchy resources: Integration -> Upstream API
  const [integrations, setIntegrations] = useState([]);
  const [hierarchyStatus, setHierarchyStatus] = useState("idle");
  const [activeIntegration, setActiveIntegration] = useState(null);
  const [upstreamApis, setUpstreamApis] = useState([]);
  const [activeUpstreamApi, setActiveUpstreamApi] = useState(null);

  const projectRequest = useRef(0);
  const hierarchyRequest = useRef(0);

  const clearHierarchyResources = () => {
    hierarchyRequest.current += 1;
    setHierarchyStatus("idle");
    setIntegrations([]);
    setActiveIntegration(null);
    setUpstreamApis([]);
    setActiveUpstreamApi(null);
  };

  const syncUpstreamApis = (integ) => {
    if (!integ) {
      setUpstreamApis([]);
      setActiveUpstreamApi(null);
      return;
    }

    const apis = integ.upstreamApis || [];
    setUpstreamApis(apis);

    const savedApiId = localStorage.getItem("apiShield_activeUpstreamApiId");
    const savedApi = apis.find((a) => a._id === savedApiId);
    const nextApi = savedApi || apis[0] || null;
    setActiveUpstreamApi(nextApi);
    if (nextApi) {
      localStorage.setItem("apiShield_activeUpstreamApiId", nextApi._id);
    } else {
      localStorage.removeItem("apiShield_activeUpstreamApiId");
    }
  };

  const publishHierarchyResources = (organizationId, projectId, integrationList) => {
    if (localStorage.getItem("apiShield_activeOrgId") !== organizationId ||
        localStorage.getItem("apiShield_activeProjectId") !== projectId) return;
    hierarchyRequest.current += 1;
    setIntegrations(integrationList);
    setHierarchyStatus("ready");

    // Restore or select active integration
    const savedIntegId = localStorage.getItem("apiShield_activeIntegrationId");
    const savedInteg = integrationList.find((i) => i._id === savedIntegId);
    const nextInteg = savedInteg || integrationList[0] || null;
    setActiveIntegration(nextInteg);
    if (nextInteg) {
      localStorage.setItem("apiShield_activeIntegrationId", nextInteg._id);
    } else {
      localStorage.removeItem("apiShield_activeIntegrationId");
    }

    // Sync upstream APIs from active integration
    syncUpstreamApis(nextInteg);
  };

  const fetchHierarchyResources = async (organizationId, projectId) => {
    if (!organizationId || !projectId) {
      clearHierarchyResources();
      return;
    }
    if (localStorage.getItem("apiShield_activeOrgId") !== organizationId ||
        localStorage.getItem("apiShield_activeProjectId") !== projectId) return;

    const request = ++hierarchyRequest.current;
    setHierarchyStatus("loading");
    try {
      const response = await integrationsApi.getAll(organizationId, projectId);
      if (request !== hierarchyRequest.current) return;
      const integrationList = response.data?.data || [];
      publishHierarchyResources(organizationId, projectId, integrationList);
    } catch {
      if (request === hierarchyRequest.current) setHierarchyStatus("error");
    }
  };

  const fetchProjects = async (organizationId) => {
    const request = ++projectRequest.current;
    if (!organizationId) {
      setProjects([]);
      setActiveProject(null);
      clearHierarchyResources();
      return [];
    }

    try {
      const response = await projectsApi.getAll(organizationId);
      if (request !== projectRequest.current) return [];
      const authorizedProjects = response.data?.data || [];
      setProjects(authorizedProjects);

      const savedProjectId = localStorage.getItem("apiShield_activeProjectId");
      const savedProject = authorizedProjects.find(
        (project) => project._id === savedProjectId
      );
      const nextProject = savedProject || authorizedProjects[0] || null;
      setActiveProject(nextProject);
      if (nextProject) {
        localStorage.setItem("apiShield_activeProjectId", nextProject._id);
        await fetchHierarchyResources(organizationId, nextProject._id);
      } else {
        localStorage.removeItem("apiShield_activeProjectId");
        clearHierarchyResources();
      }
      return authorizedProjects;
    } catch {
      if (request !== projectRequest.current) return [];
      setProjects([]);
      setActiveProject(null);
      clearHierarchyResources();
      return [];
    }
  };

  const fetchOrganizations = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await organizationsApi.getAll();
      const orgs = response.data?.data || [];
      setOrganizations(orgs);

      // Persist user's selected active organization across page refreshes
      const savedOrgId = localStorage.getItem("apiShield_activeOrgId");
      const savedOrg = orgs.find((org) => org._id === savedOrgId);

      if (savedOrg) {
        setActiveOrg(savedOrg);
        await fetchProjects(savedOrg._id);
      } else if (orgs.length > 0) {
        setActiveOrg(orgs[0]);
        localStorage.setItem("apiShield_activeOrgId", orgs[0]._id);
        await fetchProjects(orgs[0]._id);
      } else {
        setActiveOrg(null);
        setProjects([]);
        setActiveProject(null);
        clearHierarchyResources();
      }
    } catch {
      setError("Failed to load organizations.");
    } finally {
      setIsLoading(false);
    }
  };

  const switchOrg = async (org) => {
    if (!org) return;
    setProjects([]);
    setActiveOrg(org);
    localStorage.setItem("apiShield_activeOrgId", org._id);
    localStorage.removeItem("apiShield_activeProjectId");
    localStorage.removeItem("apiShield_activeIntegrationId");
    localStorage.removeItem("apiShield_activeUpstreamApiId");
    setActiveProject(null);
    clearHierarchyResources();
    await fetchProjects(org._id);
  };

  const switchProject = async (project) => {
    clearHierarchyResources();
    if (!project) {
      setActiveProject(null);
      localStorage.removeItem("apiShield_activeProjectId");
      return;
    }
    setActiveProject(project);
    localStorage.setItem("apiShield_activeProjectId", project._id);
    localStorage.removeItem("apiShield_activeIntegrationId");
    localStorage.removeItem("apiShield_activeUpstreamApiId");
    if (activeOrg?._id) {
      await fetchHierarchyResources(activeOrg._id, project._id);
    }
  };

  const switchIntegration = (integ) => {
    setActiveIntegration(integ);
    if (integ?._id) {
      localStorage.setItem("apiShield_activeIntegrationId", integ._id);
    } else {
      localStorage.removeItem("apiShield_activeIntegrationId");
    }
    syncUpstreamApis(integ);
  };

  const switchUpstreamApi = (api) => {
    setActiveUpstreamApi(api);
    if (api?._id) {
      localStorage.setItem("apiShield_activeUpstreamApiId", api._id);
    } else {
      localStorage.removeItem("apiShield_activeUpstreamApiId");
    }
  };

  const addOrg = async (org) => {
    const orgWithRole = {
      ...org,
      role: org.role || "OWNER",
    };
    setOrganizations((prev) => {
      const exists = prev.some((o) => o._id === orgWithRole._id);
      if (exists) {
        return prev.map((o) => (o._id === orgWithRole._id ? orgWithRole : o));
      }
      return [...prev, orgWithRole];
    });
    await switchOrg(orgWithRole);
  };

  const updateOrg = (updatedOrg) => {
    setOrganizations((prev) =>
      prev.map((org) => (org._id === updatedOrg._id ? { ...org, ...updatedOrg } : org))
    );
    setActiveOrg((prev) => (prev?._id === updatedOrg._id ? { ...prev, ...updatedOrg } : prev));
  };

  const removeOrg = (orgId) => {
    setOrganizations((prev) => {
      const remaining = prev.filter((org) => org._id !== orgId);
      if (activeOrg?._id === orgId) {
        if (remaining.length > 0) {
          switchOrg(remaining[0]);
        } else {
          setActiveOrg(null);
          localStorage.removeItem("apiShield_activeOrgId");
          setProjects([]);
          setActiveProject(null);
          clearHierarchyResources();
        }
      }
      return remaining;
    });
  };

  const addProject = (project) => {
    setProjects((prev) => [...prev, project]);
    switchProject(project);
  };

  const updateProject = (updatedProject) => {
    setProjects((prev) =>
      prev.map((p) => (p._id === updatedProject._id ? { ...p, ...updatedProject } : p))
    );
    setActiveProject((prev) => (prev?._id === updatedProject._id ? { ...prev, ...updatedProject } : prev));
  };

  const removeProject = (projectId) => {
    setProjects((prev) => {
      const remaining = prev.filter((p) => p._id !== projectId);
      if (activeProject?._id === projectId) {
        if (remaining.length > 0) {
          switchProject(remaining[0]);
        } else {
          setActiveProject(null);
          localStorage.removeItem("apiShield_activeProjectId");
          clearHierarchyResources();
        }
      }
      return remaining;
    });
  };

  return (
    <OrgContext.Provider
      value={{
        organizations,
        activeOrg,
        isLoading,
        error,
        fetchOrganizations,
        switchOrg,
        addOrg,
        updateOrg,
        removeOrg,
        projects,
        activeProject,
        fetchProjects,
        switchProject,
        addProject,
        updateProject,
        removeProject,
        // Compatibility stubs
        integrations,
        hierarchyStatus,
        activeIntegration,
        switchIntegration,
        upstreamApis,
        activeUpstreamApi,
        switchUpstreamApi,
        fetchHierarchyResources,
        publishHierarchyResources,
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const context = useContext(OrgContext);
  if (!context) {
    throw new Error("useOrg must be used inside <OrgProvider>");
  }
  return context;
}
