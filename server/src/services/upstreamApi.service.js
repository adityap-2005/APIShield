import auditLogService from "./auditLog.service.js";
import { AUDIT_ACTIONS } from "../constants/auditActions.js";
import { AUDIT_ENTITY_TYPES } from "../constants/auditEntityTypes.js";
import mongoose from "mongoose";
import { validateUpstreamConfig } from "../utils/upstreamConfig.js";
import Environment from "../models/environment.model.js";
import UpstreamApi from "../models/upstreamApi.model.js";
import Integration from "../models/integration.model.js";
import ApiError from "../utils/ApiError.js";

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


class UpstreamApiService {

    async createUpstreamApi(
        userId,
        organizationId,
        projectId,
        integrationId,
        data,
        environmentId = null
    ) {

        environmentId ||= data.environmentId || null;
        const {
            name,
            baseUrl,
            path,
            authentication = { type: "NONE" },
            upstreamCredential
        } = data;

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
                "You do not have permission to create an upstream API."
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

        if (environmentId && !await Environment.exists({
            _id: environmentId, organizationId, projectId, integrationId, status: "ACTIVE"
        })) {
            throw new ApiError(400, "Select an active environment in this integration.");
        }

        validateUpstreamConfig({ baseUrl, path, authentication, credential: upstreamCredential });
        const encryptedCredentialData =
            authentication.type === "NONE" ? null : encrypt(upstreamCredential);

        let upstreamApi;

        try {

            const actor = await auditLogService.getActor(userId);
            upstreamApi = await mongoose.connection.transaction(async (session) => {
            const [created] = await UpstreamApi.create([{
                    organizationId,
                    projectId,
                    integrationId,
                    ...(environmentId ? { environmentId } : {}),
                    name,
                    baseUrl,
                    path,
                    authentication,

                    encryptedCredential:
                        encryptedCredentialData?.encryptedData,

                    encryptionIv:
                        encryptedCredentialData?.iv,

                    encryptionAuthTag:
                        encryptedCredentialData?.authTag,

                    createdBy: userId
                }], { session });
                await auditLogService.log({
                    organizationId, projectId, actor, session, action: AUDIT_ACTIONS.UPSTREAM_CREATED,
                    entity: { id: created._id, type: AUDIT_ENTITY_TYPES.UPSTREAM_API, name: created.name }
                });
                return created;
            });

        } catch (error) {

            if (error.code === 11000) {
                throw new ApiError(
                    409,
                    `${name} upstream API already exists in this integration.`
                );
            }

            throw error;
        }

        upstreamApi.encryptedCredential = undefined;
        upstreamApi.encryptionIv = undefined;
        upstreamApi.encryptionAuthTag = undefined;

        return upstreamApi;
    }

    async getUpstreamApis(
        userId,
        organizationId,
        projectId,
        integrationId,
        environmentId = null,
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
                integrationId,
                organizationId,
                projectId,
                ...(environmentId ? { environmentId } : {})
            }).skip(skip).limit(limit)
                .select(
                    "_id integrationId name baseUrl path status lastUsed createdAt updatedAt"
                )
                .sort({
                    createdAt: -1,
                    _id: -1
                });

        return upstreamApis;
    }

    async getUpstreamApi(
        userId,
        organizationId,
        projectId,
        integrationId,
        upstreamApiId,
        environmentId = null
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

        const upstreamApi =
            await UpstreamApi.findOne({
                _id: upstreamApiId,
                integrationId,
                organizationId,
                projectId,
                ...(environmentId ? { environmentId } : {})
            })
                .select(
                    "_id integrationId name baseUrl path authentication status lastUsed createdAt updatedAt"
                );

        if (!upstreamApi) {
            throw new ApiError(
                404,
                "Upstream API not found."
            );
        }

        return upstreamApi;
    }

    async updateUpstreamApi(
        userId,
        organizationId,
        projectId,
        integrationId,
        upstreamApiId,
        data,
        environmentId = null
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
                "You do not have permission to update this upstream API."
            );
        }

        const upstreamApi =
            await UpstreamApi.findOne({
                _id: upstreamApiId,
                integrationId,
                organizationId,
                projectId,
                ...(environmentId ? { environmentId } : {})
            }).select("+encryptedCredential +encryptionIv +encryptionAuthTag");

        if (!upstreamApi) {
            throw new ApiError(
                404,
                "Upstream API not found."
            );
        }

        const allowedFields = [
            "name",
            "baseUrl",
            "path",
            "authentication",
            "status"
        ];

        for (const field of allowedFields) {
            if (data[field] !== undefined) {
                upstreamApi[field] = data[field];
            }
        }

        validateUpstreamConfig({
            baseUrl: upstreamApi.baseUrl,
            path: upstreamApi.path,
            authentication: upstreamApi.authentication,
            credential: data.upstreamCredential,
            hasCredential: Boolean(upstreamApi.encryptedCredential && upstreamApi.encryptionIv && upstreamApi.encryptionAuthTag)
        });
        if (upstreamApi.authentication.type === "NONE") {
            upstreamApi.encryptedCredential = undefined;
            upstreamApi.encryptionIv = undefined;
            upstreamApi.encryptionAuthTag = undefined;
        } else if (data.upstreamCredential !== undefined) {
            const credential = encrypt(data.upstreamCredential);
            upstreamApi.encryptedCredential = credential.encryptedData;
            upstreamApi.encryptionIv = credential.iv;
            upstreamApi.encryptionAuthTag = credential.authTag;
        }

        try {

            const actor = await auditLogService.getActor(userId);
            await mongoose.connection.transaction(async (session) => {
                await upstreamApi.save({ session });
                await auditLogService.log({
                    organizationId, projectId, actor, session, action: AUDIT_ACTIONS.UPSTREAM_UPDATED,
                    entity: { id: upstreamApi._id, type: AUDIT_ENTITY_TYPES.UPSTREAM_API, name: upstreamApi.name }
                });
            });

        } catch (error) {

            if (error.code === 11000) {
                throw new ApiError(
                    409,
                    `${upstreamApi.name} upstream API already exists in this integration.`
                );
            }

            throw error;
        }

        upstreamApi.encryptedCredential = undefined;
        upstreamApi.encryptionIv = undefined;
        upstreamApi.encryptionAuthTag = undefined;

        return upstreamApi;
    }

    async deleteUpstreamApi(
        userId,
        organizationId,
        projectId,
        integrationId,
        upstreamApiId,
        environmentId = null
    ) {
        await _getOrganizationById(organizationId);

        const membership = await _getActiveMembership(
            userId,
            organizationId
        );

        await _getProjectById(projectId, organizationId);

        const projectMembership = await _getActiveProjectMembership(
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
                "You do not have permission to delete this upstream API."
            );
        }

        const integration = await Integration.findOne({
            _id: integrationId,
            organizationId,
            projectId
        });

        if (!integration) {
            throw new ApiError(404, "Integration not found.");
        }

        const upstreamApi = await UpstreamApi.findOne({
            _id: upstreamApiId,
            organizationId,
            projectId,
            integrationId,
                ...(environmentId ? { environmentId } : {})
        });

        if (!upstreamApi) {
            throw new ApiError(404, "Upstream API not found.");
        }

        const actor = await auditLogService.getActor(userId);
        await mongoose.connection.transaction(async (session) => {
            const result = await UpstreamApi.deleteOne({ _id: upstreamApi._id, organizationId, projectId }, { session });
            if (!result.deletedCount) throw new ApiError(404, "Upstream API not found.");
            await auditLogService.log({
                organizationId, projectId, actor, session, action: AUDIT_ACTIONS.UPSTREAM_DELETED,
                entity: { id: upstreamApi._id, type: AUDIT_ENTITY_TYPES.UPSTREAM_API, name: upstreamApi.name }
            });
        });

        return {
            id: upstreamApi._id,
            name: upstreamApi.name,
            deleted: true
        };
    }

}

const upstreamApiService =
    new UpstreamApiService();

export default upstreamApiService;