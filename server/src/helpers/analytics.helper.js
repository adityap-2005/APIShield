import ApiUsage from "../models/apiUsage.model.js";

export async function _getOverview(scope) {
    const [overview] = await ApiUsage.aggregate([
        {
            $match: scope
        },
        {
            $group: {
                _id: null,
                totalRequests: { $sum: 1 },
                successfulRequests: {
                    $sum: {
                        $cond: [
                            { $and: [{ $gte: ["$statusCode", 200] }, { $lt: ["$statusCode", 300] }] },
                            1,
                            0
                        ]
                    }
                },
                failedRequests: {
                    $sum: {
                        $cond: [
                            { $or: [{ $lt: ["$statusCode", 200] }, { $gte: ["$statusCode", 300] }] },
                            1,
                            0
                        ]
                    }
                },
                averageResponseTime: { $avg: "$responseTime" }
            }
        },
        {
            $project: {
                _id: 0,
                totalRequests: 1,
                successfulRequests: 1,
                failedRequests: 1,
                averageResponseTime: { $round: ["$averageResponseTime", 2] }
            }
        }
    ]);

    return {
        totalRequests: overview?.totalRequests || 0,
        successfulRequests: overview?.successfulRequests || 0,
        failedRequests: overview?.failedRequests || 0,
        averageResponseTime: overview?.averageResponseTime || 0
    };
}

export async function _getRequestsOverTime(scope) {
    return ApiUsage.aggregate([
        { $match: scope },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, requests: { $sum: 1 } } },
        { $project: { _id: 0, date: "$_id", requests: 1 } },
        { $sort: { date: 1 } }
    ]);
}

export async function _getRequestsByApiKey(scope) {
    return ApiUsage.aggregate([
        { $match: scope },
        { $group: { _id: "$apiKeyId", requests: { $sum: 1 } } },
        { $sort: { requests: -1 } },
        { $lookup: { from: "apikeys", localField: "_id", foreignField: "_id", as: "apiKey" } },
        { $unwind: { path: "$apiKey", preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, apiKeyId: "$_id", requests: 1, name: "$apiKey.name" } }
    ]);
}

export async function _getRequestsByProject(scope) {
    return ApiUsage.aggregate([
        { $match: scope },
        { $group: { _id: "$projectId", requests: { $sum: 1 } } },
        { $sort: { requests: -1 } },
        { $lookup: { from: "projects", localField: "_id", foreignField: "_id", as: "project" } },
        { $unwind: { path: "$project", preserveNullAndEmptyArrays: true } },
        { $project: { _id: 0, projectId: "$_id", requests: 1, name: "$project.name" } }
    ]);
}

export async function _getRequestsByMethod(scope) {
    return ApiUsage.aggregate([
        { $match: scope },
        { $group: { _id: "$method", requests: { $sum: 1 } } },
        { $sort: { requests: -1 } },
        { $project: { _id: 0, method: "$_id", requests: 1 } }
    ]);
}

export async function _getRequestsByEnvironment(scope) {
    return ApiUsage.aggregate([
        { $match: { ...scope, environmentId: { $ne: null } } },
        { $group: { _id: "$environmentId", requests: { $sum: 1 } } },
        { $lookup: { from: "environments", localField: "_id", foreignField: "_id", as: "environment" } },
        { $project: { _id: 0, environmentId: "$_id", environment: { $first: "$environment.name" }, requests: 1 } },
        { $sort: { requests: -1 } }
    ]);
}

export async function _getRequestsByStatusCode(scope) {
    return ApiUsage.aggregate([
        { $match: scope },
        { $group: { _id: "$statusCode", requests: { $sum: 1 } } },
        { $sort: { requests: -1 } },
        { $project: { _id: 0, statusCode: "$_id", requests: 1 } }
    ]);
}

export async function _getTopEndpoints(scope) {
    return ApiUsage.aggregate([
        {
            $match: scope
        },

        {
            $group: {
                _id: {
                    method: "$method",
                    projectId: "$projectId",
                    upstreamApiId: "$upstreamApiId"
                },
                requests: { $sum: 1 },
                failed: { $sum: { $cond: [{ $or: [{ $lt: ["$statusCode", 200] }, { $gte: ["$statusCode", 300] }] }, 1, 0] } },
                latencyPercentiles: { $percentile: { input: "$responseTime", p: [0.95], method: "approximate" } },
                avgLatency: { $avg: "$responseTime" }
            }
        },

        {
            $sort: {
                requests: -1
            }
        },

        {
            $limit: 10
        },

        {
            $lookup: {
                from: "upstreamapis",
                localField: "_id.upstreamApiId",
                foreignField: "_id",
                as: "upstreamApi"
            }
        },

        {
            $unwind: {
                path: "$upstreamApi",
                preserveNullAndEmptyArrays: true
            }
        },

        {
            $lookup: {
                from: "integrations",
                localField: "upstreamApi.integrationId",
                foreignField: "_id",
                as: "integration"
            }
        },

        {
            $unwind: {
                path: "$integration",
                preserveNullAndEmptyArrays: true
            }
        },

        {
            $project: {
                _id: 0,
                method: "$_id.method",
                endpoint: "$upstreamApi.path",
                upstreamApiId: "$upstreamApi._id",
                upstreamName: "$upstreamApi.name",
                projectId: "$_id.projectId",
                failed: 1,
                avgLatency: 1,
                p95Latency: { $first: "$latencyPercentiles" },
                requests: 1,
                integrationId: "$integration._id",
                integrationName: "$integration.name"
            }
        }
    ]);
}
