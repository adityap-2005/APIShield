/**
 * gateway.js
 *
 * API functions for APIShield Gateway testing and execution.
 */

import axios from "axios";

export function getGatewayPath(organizationId, projectId, upstreamApiId) {
  return `/organizations/${organizationId}/projects/${projectId}/gateway/upstream/${upstreamApiId}`;
}

export function getGatewayUrl(organizationId, projectId, upstreamApiId) {
  const base = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");
  return `${base}${getGatewayPath(organizationId, projectId, upstreamApiId)}`;
}

const gatewayApi = {
  // Any HTTP method is forwarded through the configured Upstream API.
  call: (organizationId, projectId, upstreamApiId, apiKey, {
    method = "GET",
    queryParams = {},
    body,
    headers = {},
  } = {}) => {
    return axios({
      method,
      timeout: 15000,
      url: getGatewayUrl(organizationId, projectId, upstreamApiId),
      params: queryParams,
      data: body,
      headers: {
        "x-api-key": apiKey,
        ...headers,
      },
    });
  },
};

export default gatewayApi;
