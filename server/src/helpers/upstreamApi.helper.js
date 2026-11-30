import UpstreamApi from "../models/upstreamApi.model.js";
import ApiError from "../utils/ApiError.js";


export const _getUpstreamApiWithCredential = async (
    upstreamApiId,
    organizationId,
    projectId
) => {

    const query = {
        _id: upstreamApiId,
        organizationId,
        projectId,
        // A pending migration must not re-enable an upstream from a disabled scope.
        environmentId: null
    };

    const upstreamApi =
        await UpstreamApi.findOne(query).setOptions({ strictQuery: false }).select(
            "+encryptedCredential +encryptionIv +encryptionAuthTag"
        );

    if (!upstreamApi) {
        throw new ApiError(
            404,
            "Upstream API not found."
        );
    }

    return upstreamApi;
};