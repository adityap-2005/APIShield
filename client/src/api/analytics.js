/**
 * analytics.js
 *
 * API functions for Analytics.
 * Backend route: GET /organizations/:organizationId/analytics
 * Requires OWNER or ADMIN role in the organization.
 */

import axiosInstance from "./axiosInstance";

const analyticsApi = {
  // GET /api/v1/organizations/:organizationId/analytics
  // Returns: {
  //   success: true,
  //   data: {
  //     overview: { totalRequests, successfulRequests, failedRequests, averageResponseTime },
  //     requestsOverTime: [{ date, requests }],
  //     requestsByApiKey: [{ apiKeyId, requests, name, environment }],
  //     requestsByProject: [{ projectId, requests, name }],
  //     requestsByMethod: [{ method, requests }],
  //     requestsByEnvironment: [{ environment, requests }],
  //     requestsByStatusCode: [{ statusCode, requests }],
  //     topEndpoints: [{ method, endpoint, requests }]
  //   }
  // }
  getAnalytics: (organizationId, params, options = {}) =>
    axiosInstance.get(`/organizations/${organizationId}/analytics`, { ...options, params }),
};

export default analyticsApi;
