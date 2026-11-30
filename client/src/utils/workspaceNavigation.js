const projectDetail = /^(.*\/projects\/)[^/]+\/?$/;
const projectQueryPages = /\/(?:api-keys|integrations|upstream-apis)\/?$/;
const testPages = /\/(?:test-api|upstream-apis\/test)\/?$/;

export function organizationDestination(pathname, organizationId) {
  if (!pathname.startsWith("/org/")) {
    return projectDetail.test(pathname) ? `/org/${organizationId}/projects` : null;
  }
  if (projectDetail.test(pathname)) return `/org/${organizationId}/projects`;
  return pathname.replace(/^\/org\/[^/]+/, `/org/${organizationId}`);
}

export function projectDestination(pathname, search, projectId) {
  const detail = pathname.match(projectDetail);
  if (detail) return `${detail[1]}${projectId}`;
  if (!projectQueryPages.test(pathname) && !testPages.test(pathname)) return null;

  const params = new URLSearchParams(search);
  params.set("projectId", projectId);
  params.delete("integrationId");
  params.delete("upstreamApiId");
  params.delete("action");
  return `${pathname}?${params}`;
}
