export const serializeApiKey = (apiKey) => {
    return {
        _id: apiKey._id,
        organizationId: apiKey.organizationId,
        projectId: apiKey.projectId,
        environmentId: apiKey.environmentId,
        name: apiKey.name,
        description: apiKey.description,
        publicKeyId: apiKey.publicKeyId,
        status: apiKey.status,
        expiresAt: apiKey.expiresAt,
        lastUsedAt: apiKey.lastUsedAt,
        createdBy: apiKey.createdBy,
        revokedAt: apiKey.revokedAt,
        revokedBy: apiKey.revokedBy,
        archivedAt: apiKey.archivedAt,
        archivedBy: apiKey.archivedBy,
        lastRotatedAt: apiKey.lastRotatedAt,
        rotatedBy: apiKey.rotatedBy,
        createdAt: apiKey.createdAt,
        updatedAt: apiKey.updatedAt
    };
};