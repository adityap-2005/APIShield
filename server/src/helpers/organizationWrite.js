import mongoose from "mongoose";
import Organization from "../models/organization.model.js";
import ApiError from "../utils/ApiError.js";

export function withOrganizationWrite(organizationId, callback) {
    return mongoose.connection.transaction(async (session) => {
        // A shared write serializes membership and invitation checks across documents.
        const result = await Organization.updateOne(
            { _id: organizationId }, { $inc: { __v: 1 } }, { session, timestamps: false }
        );
        if (!result.matchedCount) throw new ApiError(404, "Organization not found.");
        return callback(session);
    });
}
