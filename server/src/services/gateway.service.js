import { validateUpstreamConfig } from "../utils/upstreamConfig.js";
import { publicLookup, upstreamUrl } from "../utils/upstreamUrl.js";
import Environment from "../models/environment.model.js";
import axios from "axios";

import { _getProjectById } from "../helpers/project.helper.js";
import { _getOrganizationById } from "../helpers/organization.helper.js";
import Integration from "../models/integration.model.js";

import {
    _getUpstreamApiWithCredential
} from "../helpers/upstreamApi.helper.js";

import { decrypt } from "../utils/encryption.js";
import ApiError from "../utils/ApiError.js";
import usageService from "./usage.service.js";


class GatewayService {
    async getUpstreamApiCredential(
        upstreamApiId,
        organizationId,
        projectId,
        keyEnvironmentId
    ) {

        const upstreamApi =
            await _getUpstreamApiWithCredential(
                upstreamApiId,
                organizationId,
                projectId
            );

        const integration =
            await Integration.findOne({
                _id: upstreamApi.integrationId,
                organizationId,
                projectId
            });

        if (!integration) {
            throw new ApiError(
                404,
                "Integration not found."
            );
        }

        if (integration.status !== "ACTIVE") {
            throw new ApiError(
                400,
                "Integration is disabled."
            );
        }

        if (upstreamApi.status !== "ACTIVE") {
            throw new ApiError(
                400,
                "Upstream API is disabled."
            );
        }

        const environmentId = upstreamApi.environmentId;
        if (keyEnvironmentId && String(keyEnvironmentId) !== String(environmentId)) {
            throw new ApiError(403, "API key does not belong to this environment.");
        }
        if (environmentId && !await Environment.exists({
            _id: environmentId, organizationId, projectId,
            integrationId: upstreamApi.integrationId, status: "ACTIVE"
        })) {
            throw new ApiError(403, "Upstream environment is unavailable.");
        }

        if (upstreamApi.authentication?.type === "NONE") {
            return {
                upstreamApi,
                integration,
                credential: null
            };
        }

        const credential = decrypt(
            upstreamApi.encryptedCredential,
            upstreamApi.encryptionIv,
            upstreamApi.encryptionAuthTag
        );

        return {
            upstreamApi,
            integration,
            credential
        };
    }

    async callGateway(
        organizationId,
        projectId,
        upstreamApiId,
        apiKeyContext,
        requestContext
    ) {
        if (
            apiKeyContext.organizationId.toString() !==
            organizationId.toString()
        ) {
            throw new ApiError(
                403,
                "API key does not belong to this organization."
            );
        }

        if (
            apiKeyContext.projectId.toString() !==
            projectId.toString()
        ) {
            throw new ApiError(
                403,
                "API key does not belong to this project."
            );
        }

        await _getOrganizationById(organizationId);
        await _getProjectById(projectId, organizationId);

        const {
            upstreamApi,
            credential
        } = await this.getUpstreamApiCredential(
            upstreamApiId,
            organizationId,
            projectId,
            apiKeyContext.environmentId
        );

        const startedAt = Date.now();

        const endpoint = `upstream:${upstreamApi._id}`;

        const recordUsage = async (statusCode) => {
            try {
                await usageService.recordUsage({
                    apiKeyId: apiKeyContext.apiKeyId,
                    organizationId,
                    projectId,
                    ...(upstreamApi.environmentId ? { environmentId: upstreamApi.environmentId } : {}),
                    upstreamApiId: upstreamApi._id,
                    method: requestContext?.method || "GET",
                    endpoint,
                    statusCode,
                    responseTime: Date.now() - startedAt
                });
            } catch (usageError) {
                console.error(
                    "Failed to record gateway API usage."
                );
            }
        };

        try {
            const response =
                await this.callUpstreamApi({
                    upstreamApi,
                    credential,
                    method: requestContext?.method || "GET",
                    queryParams:
                        requestContext?.queryParams || {},
                    body:
                        requestContext?.body
                });

            await recordUsage(response.status);

            return {
                data: response.data,
                statusCode: response.status
            };

        } catch (error) {

            if (error instanceof ApiError) {
                await recordUsage(error.statusCode);
                throw error;
            }
            if (axios.isAxiosError(error)) {
                console.error("Gateway upstream error:", {
                    upstreamApiId: upstreamApi._id.toString(),
                    organizationId: organizationId.toString(),
                    projectId: projectId.toString(),
                    code: error.code || "UNKNOWN",
                    status: error.response?.status || null
                });
            }

            const statusCode =
                (
                    error.code === "ECONNABORTED" ||
                        error.code === "ETIMEDOUT"
                        ? 504
                        : 502
                );

            await recordUsage(statusCode);

            if (
                error.code === "ECONNABORTED" ||
                error.code === "ETIMEDOUT"
            ) {
                throw new ApiError(
                    504,
                    "Upstream API request timed out."
                );
            }

            if (error.response) {
                throw new ApiError(
                    502,
                    "Upstream API request failed."
                );
            }

            throw new ApiError(
                502,
                "Unable to reach upstream API."
            );
        }
    }

    async callUpstreamApi({
        upstreamApi,
        credential,
        method = "GET",
        queryParams = {},
        body
    }) {
        const authentication = upstreamApi.authentication || { type: "NONE" };
        validateUpstreamConfig({
            baseUrl: upstreamApi.baseUrl, path: upstreamApi.path, authentication,
            credential: credential ?? undefined
        });
        const config = {
            method,
            url: upstreamUrl(upstreamApi.baseUrl, upstreamApi.path, upstreamApi.authentication?.type),
            lookup: publicLookup,
            proxy: false,
            maxRedirects: 0,
            maxContentLength: 1024 * 1024,
            maxBodyLength: 100 * 1024,
            timeout: 5000,
            params: {
                ...queryParams
            }
        };

        if (authentication.type === "API_KEY_QUERY") {
            config.params[authentication.keyName] = credential;
        }

        if (authentication.type === "API_KEY_HEADER") {
            config.headers = {
                [authentication.keyName]: credential
            };
        }

        if (authentication.type === "BEARER_TOKEN") {
            config.headers = {
                Authorization: `Bearer ${credential}`
            };
        }

        if (body !== undefined) {
            config.data = body;
        }

        return axios(config);
    }
}

const gatewayService = new GatewayService();

export default gatewayService;