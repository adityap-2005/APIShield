import auditLogService from "./auditLog.service.js";
import { AUDIT_ACTIONS } from "../constants/auditActions.js";
import { AUDIT_ENTITY_TYPES } from "../constants/auditEntityTypes.js";
import { validateUpstreamConfig } from "../utils/upstreamConfig.js";
import mongoose from "mongoose";
import Integration from "../models/integration.model.js";
import ApiError from "../utils/ApiError.js";
import UpstreamApi from "../models/upstreamApi.model.js";
import { encrypt } from "../utils/encryption.js";

import {
    _getOrganizationById
} from "../helpers/organization.helper.js";

import {
    _getActiveMembership,
    _getActiveProjectMembership
} from "../helpers/membership.helper.js";

import {
    _getProjectById
} from "../helpers/project.helper.js";

import {
    ORGANIZATION_ROLES
} from "../constants/organizationRoles.js";

import {
    PROJECT_ROLES
} from "../constants/projectRoles.js";


class IntegrationService {

    async createIntegration(
        userId,
        organizationId,
        projectId,
        data
    ) {
        const {
            name,
            upstreamApiName,
            baseUrl,
            path,
            authentication,
            upstreamCredential
        } = data;

        if (!upstreamApiName) {
            throw new ApiError(
                400,
                "Upstream API name is required."
            );
        }

        if (!baseUrl) {
            throw new ApiError(
                400,
                "Upstream API base URL is required."
            );
        }

        if (!path) {
            throw new ApiError(
                400,
                "Upstream API path is required."
            );
        }

        if (authentication && authentication.type !== "NONE" && !upstreamCredential) {
            throw new ApiError(
                400,
                "Upstream credential is required."
            );
        }

        if (
            (authentication?.type === "API_KEY_QUERY" ||
                authentication?.type === "API_KEY_HEADER") &&
            !authentication.keyName
        ) {
            throw new ApiError(
                400,
                "Authentication key name is required."
            );
        }

        await _getOrganizationById(
            organizationId
        );

        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        await _getProjectById(
            projectId,
            organizationId
        );

        const projectMembership =
            await _getActiveProjectMembership(
                projectId,
                membership._id
            );

        const isOrgAdmin =
            membership.role === ORGANIZATION_ROLES.OWNER ||
            membership.role === ORGANIZATION_ROLES.ADMIN;

        const isProjectAdmin =
            projectMembership.role === PROJECT_ROLES.PROJECT_ADMIN;

        if (!isOrgAdmin && !isProjectAdmin) {
            throw new ApiError(
                403,
                "You do not have permission to create an integration."
            );
        }

        validateUpstreamConfig({
            baseUrl,
            path,
            authentication: authentication || { type: "NONE" },
            credential: upstreamCredential
        });

        const session = await mongoose.startSession();

        try {
            session.startTransaction();

            let createdIntegration;

            try {
                const integration =
                    await Integration.create(
                        [{
                            organizationId,
                            projectId,
                            name,
                            createdBy: userId
                        }],
                        { session }
                    );

                createdIntegration = integration[0];

            } catch (error) {

                if (error.code === 11000) {
                    throw new ApiError(
                        409,
                        "An integration with this name already exists in this project."
                    );
                }

                throw error;
            }

            let encryptedCredentialData;

            if (authentication && authentication.type !== "NONE") {
                if (!upstreamCredential) {
                    throw new ApiError(
                        400,
                        "Upstream credential is required."
                    );
                }

                encryptedCredentialData =
                    encrypt(upstreamCredential);
            }

            let createdUpstreamApi;

            try {

                const upstreamApi =
                    await UpstreamApi.create(
                        [{
                            organizationId,
                            projectId,
                            integrationId:
                                createdIntegration._id,
                            name: upstreamApiName,
                            baseUrl,
                            path,
                            authentication: authentication || { type: "NONE" },
                            encryptedCredential:
                                encryptedCredentialData?.encryptedData,

                            encryptionIv:
                                encryptedCredentialData?.iv,

                            encryptionAuthTag:
                                encryptedCredentialData?.authTag,

                            createdBy: userId
                        }],
                        { session }
                    );

                createdUpstreamApi =
                    upstreamApi[0];

            } catch (error) {

                if (error.code === 11000) {
                    throw new ApiError(
                        409,
                        `${upstreamApiName} upstream API already exists in this integration.`
                    );
                }

                throw error;
            }

            const actor = await auditLogService.getActor(userId);
            await auditLogService.log({
                organizationId, projectId, actor, session, action: AUDIT_ACTIONS.INTEGRATION_CREATED,
                entity: { id: createdIntegration._id, type: AUDIT_ENTITY_TYPES.INTEGRATION, name: createdIntegration.name },
                metadata: { upstreamApiId: createdUpstreamApi._id }
            });
            await session.commitTransaction();

            createdUpstreamApi.encryptedCredential = undefined;
            createdUpstreamApi.encryptionIv = undefined;
            createdUpstreamApi.encryptionAuthTag = undefined;

            return {
                integration: createdIntegration,
                upstreamApi: createdUpstreamApi
            };

        } catch (error) {

            await session.abortTransaction();

            throw error;

        } finally {

            await session.endSession();
        }
    }

    async getIntegrations(
        userId,
        organizationId,
        projectId,
        { skip = 0, limit = 200 } = {}
    ) {
        await _getOrganizationById(
            organizationId
        );

        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        await _getProjectById(
            projectId,
            organizationId
        );

        await _getActiveProjectMembership(
            projectId,
            membership._id
        );

        const integrations =
            await Integration.find({
                organizationId,
                projectId
            }).skip(skip).limit(limit).sort({
                createdAt: -1,
                    _id: -1
            });

        const integrationIds =
            integrations.map(
                (integration) => integration._id
            );

        const upstreamApis =
            await UpstreamApi.find({
                integrationId: {
                    $in: integrationIds
                },
                organizationId,
                projectId
            }).select(
                "_id integrationId name baseUrl path authentication status lastUsed createdAt updatedAt"
            );

        return integrations.map(
            (integration) => ({
                ...integration.toObject(),
                upstreamApis:
                    upstreamApis.filter(
                        (upstreamApi) =>
                            upstreamApi.integrationId.toString() ===
                            integration._id.toString()
                    )
            })
        );
    }

    async getIntegration(
        userId,
        organizationId,
        projectId,
        integrationId
    ) {
        await _getOrganizationById(
            organizationId
        );

        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        await _getProjectById(
            projectId,
            organizationId
        );

        await _getActiveProjectMembership(
            projectId,
            membership._id
        );

        const integration =
            await Integration.findOne({
                _id: integrationId,
                organizationId,
                projectId
            });

        if (!integration) {
            throw new ApiError(
                404,
                "Integration not found."
            );
        }

        const upstreamApis =
            await UpstreamApi.find({
                integrationId: integration._id,
                organizationId,
                projectId
            }).select(
                "_id integrationId name baseUrl path status lastUsed createdAt updatedAt"
            );

        return {
            ...integration.toObject(),
            upstreamApis
        };
    }

    async updateIntegration(
        userId,
        organizationId,
        projectId,
        integrationId,
        data
    ) {
        await _getOrganizationById(
            organizationId
        );

        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        await _getProjectById(
            projectId,
            organizationId
        );

        const projectMembership =
            await _getActiveProjectMembership(
                projectId,
                membership._id
            );

        const isOrgAdmin =
            membership.role === ORGANIZATION_ROLES.OWNER ||
            membership.role === ORGANIZATION_ROLES.ADMIN;

        const isProjectAdmin =
            projectMembership.role === PROJECT_ROLES.PROJECT_ADMIN;

        if (!isOrgAdmin && !isProjectAdmin) {
            throw new ApiError(
                403,
                "You do not have permission to update this integration."
            );
        }

        const integration =
            await Integration.findOne({
                _id: integrationId,
                organizationId,
                projectId
            });

        if (!integration) {
            throw new ApiError(
                404,
                "Integration not found."
            );
        }

        const allowedFields = [
            "name",
            "status"
        ];

        for (const field of allowedFields) {
            if (data[field] !== undefined) {
                integration[field] = data[field];
            }
        }

        const actor = await auditLogService.getActor(userId);
        await mongoose.connection.transaction(async (session) => {
            await integration.save({ session });
            await auditLogService.log({
                organizationId, projectId, actor, session, action: AUDIT_ACTIONS.INTEGRATION_UPDATED,
                entity: { id: integration._id, type: AUDIT_ENTITY_TYPES.INTEGRATION, name: integration.name }
            });
        });

        return integration;
    }

    async disableIntegration(
        userId,
        organizationId,
        projectId,
        integrationId
    ) {
        await _getOrganizationById(
            organizationId
        );

        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        await _getProjectById(
            projectId,
            organizationId
        );

        const projectMembership =
            await _getActiveProjectMembership(
                projectId,
                membership._id
            );

        const isOrgAdmin =
            membership.role === ORGANIZATION_ROLES.OWNER ||
            membership.role === ORGANIZATION_ROLES.ADMIN;

        const isProjectAdmin =
            projectMembership.role === PROJECT_ROLES.PROJECT_ADMIN;

        if (!isOrgAdmin && !isProjectAdmin) {
            throw new ApiError(
                403,
                "You do not have permission to disable this integration."
            );
        }

        const integration =
            await Integration.findOne({
                _id: integrationId,
                organizationId,
                projectId
            });

        if (!integration) {
            throw new ApiError(
                404,
                "Integration not found."
            );
        }

        integration.status = "DISABLED";

        const actor = await auditLogService.getActor(userId);
        await mongoose.connection.transaction(async (session) => {
            await integration.save({ session });
            await auditLogService.log({
                organizationId, projectId, actor, session, action: AUDIT_ACTIONS.INTEGRATION_DISABLED,
                entity: { id: integration._id, type: AUDIT_ENTITY_TYPES.INTEGRATION, name: integration.name }
            });
        });

        return integration;
    }
}


const integrationService = new IntegrationService();

export default integrationService;