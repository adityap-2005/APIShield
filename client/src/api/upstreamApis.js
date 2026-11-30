import { readListPages } from "./readListPages";
/**
 * upstreamApis.js
 *
 * API functions for Upstream API endpoints management within an Integration.
 * Routes: /organizations/:organizationId/projects/:projectId/integrations/:integrationId/upstream-apis/...
 */

import axiosInstance from "./axiosInstance";

const upstreamApisApi = {
  // POST /api/v1/organizations/:organizationId/projects/:projectId/integrations/:integrationId/upstream-apis
  // Body: { name, baseUrl, path, upstreamCredential, authentication? }
  // Returns: { success: true, data: upstreamApi }
  create: (organizationId, projectId, integrationId, data) => {
    return axiosInstance.post(
      `/organizations/${organizationId}/projects/${projectId}/integrations/${integrationId}/upstream-apis`,
      data
    );
  },

  // GET /api/v1/organizations/:organizationId/projects/:projectId/integrations/:integrationId/upstream-apis
  // Returns: { success: true, data: [upstreamApi] }
  getAll: (organizationId, projectId, integrationId) =>
    readListPages((params) => axiosInstance.get(`/organizations/${organizationId}/projects/${projectId}/integrations/${integrationId}/upstream-apis`, { params })),

  // GET /api/v1/organizations/:organizationId/projects/:projectId/integrations/:integrationId/upstream-apis/:upstreamApiId
  // Returns: { success: true, data: upstreamApi }
  getById: (organizationId, projectId, integrationId, upstreamApiId) => {
    return axiosInstance.get(
      `/organizations/${organizationId}/projects/${projectId}/integrations/${integrationId}/upstream-apis/${upstreamApiId}`
    );
  },

  // PATCH /api/v1/organizations/:organizationId/projects/:projectId/integrations/:integrationId/upstream-apis/:upstreamApiId
  // Body: { name?, baseUrl?, path?, status?, upstreamCredential? }
  // Returns: { success: true, data: upstreamApi }
  update: (organizationId, projectId, integrationId, upstreamApiId, data) => {
    return axiosInstance.patch(
      `/organizations/${organizationId}/projects/${projectId}/integrations/${integrationId}/upstream-apis/${upstreamApiId}`,
      data
    );
  },
};

export default upstreamApisApi;
