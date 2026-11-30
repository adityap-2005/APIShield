import mongoose from "mongoose";
import ProjectMembership from "../models/projectMembership.model.js";
import ApiError from "../utils/ApiError.js";
import { ORGANIZATION_ROLES } from "../constants/organizationRoles.js";
import { _getOrganizationById } from "../helpers/organization.helper.js";
import {
    _getActiveMembership
} from "../helpers/membership.helper.js";
import {
    _getOverview,
    _getRequestsOverTime,
    _getRequestsByApiKey,
    _getRequestsByProject,
    _getRequestsByMethod,
    _getRequestsByEnvironment,
    _getRequestsByStatusCode,
    _getTopEndpoints
} from "../helpers/analytics.helper.js";

class AnalyticsService {

    async getAnalytics(
        organizationId,
        userId,
        { from, to, method, outcome } = {}
    ) {
        await _getOrganizationById(
            organizationId
        );

        const organizationMembership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        const scope = { organizationId: new mongoose.Types.ObjectId(organizationId) };
        if (![ORGANIZATION_ROLES.OWNER, ORGANIZATION_ROLES.ADMIN].includes(organizationMembership.role)) {
            const projectIds = await ProjectMembership.distinct("projectId", {
                organizationId,
                membershipId: organizationMembership._id
            });
            scope.projectId = { $in: projectIds };
        }

        const parseDay = (value) => {
            if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                throw new ApiError(400, "Use YYYY-MM-DD for analytics dates.");
            }
            const date = new Date(`${value}T00:00:00.000Z`);
            if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
                throw new ApiError(400, "Invalid analytics date.");
            }
            return date;
        };
        const day = 86400000;
        const end = to === undefined ? new Date(Math.floor(Date.now() / day) * day) : parseDay(to);
        const start = from === undefined ? new Date(end.getTime() - 89 * day) : parseDay(from);
        if (start && end && start > end) throw new ApiError(400, "Start date must precede end date.");
        if (end.getTime() - start.getTime() >= 366 * day) throw new ApiError(400, "Analytics range is limited to 366 days.");
        scope.createdAt = { $gte: start, $lt: new Date(end.getTime() + day) };
        if (method !== undefined) {
            if (typeof method !== "string" || !/^[A-Z]{3,12}$/.test(method)) {
                throw new ApiError(400, "Invalid analytics HTTP method.");
            }
            scope.method = method;
        }
        if (outcome === "SUCCESS") {
            scope.statusCode = { $gte: 200, $lt: 300 };
        } else if (outcome === "FAILED") {
            scope.$or = [{ statusCode: { $lt: 200 } }, { statusCode: { $gte: 300 } }];
        } else if (outcome !== undefined) {
            throw new ApiError(400, "Invalid analytics outcome.");
        }

        const overview =
            await _getOverview(scope);

        const requestsOverTime =
            await _getRequestsOverTime(scope);

        const requestsByApiKey =
            await _getRequestsByApiKey(scope);

        const requestsByProject =
            await _getRequestsByProject(scope);

        const requestsByMethod =
            await _getRequestsByMethod(scope);

        const requestsByEnvironment =
            await _getRequestsByEnvironment(scope);

        const requestsByStatusCode =
            await _getRequestsByStatusCode(scope);

        const topEndpoints =
            await _getTopEndpoints(scope);

        return {
            overview,
            requestsOverTime,
            requestsByApiKey,
            requestsByProject,
            requestsByMethod,
            requestsByEnvironment,
            requestsByStatusCode,
            topEndpoints
        };
    }

}

export default new AnalyticsService();