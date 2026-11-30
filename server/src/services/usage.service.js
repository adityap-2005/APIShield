import ApiKey from "../models/apiKey.model.js";

import ApiUsage from "../models/apiUsage.model.js";
import UpstreamApi from "../models/upstreamApi.model.js";

class UsageService {
    async recordUsage(usageData) {
        const usedAt = new Date();
        const usageRecord = await ApiUsage.create(usageData);

        await ApiKey.updateOne(
            { _id: usageData.apiKeyId, organizationId: usageData.organizationId, projectId: usageData.projectId },
            { $max: { lastUsedAt: usedAt } },
            { timestamps: false }
        );

        if (usageData.upstreamApiId) {
            try {
                await UpstreamApi.updateOne(
                    {
                        _id: usageData.upstreamApiId,
                        organizationId: usageData.organizationId,
                        projectId: usageData.projectId,
                    },
                    {
                        $max: { lastUsed: usedAt },
                    }
                );
            } catch (error) {
                console.error("Failed to update upstream API last-used timestamp:", {
                    upstreamApiId: usageData.upstreamApiId.toString(),
                    organizationId: usageData.organizationId.toString(),
                    projectId: usageData.projectId.toString(),
                    code: typeof error.code === "number"
                        ? error.code
                        : null
                });
            }
        }

        return usageRecord;
    }
}

export default new UsageService();
