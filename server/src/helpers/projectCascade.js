import ApiKey from "../models/apiKey.model.js";
import ApiUsage from "../models/apiUsage.model.js";
import Environment from "../models/environment.model.js";
import Integration from "../models/integration.model.js";
import ProjectMembership from "../models/projectMembership.model.js";
import UpstreamApi from "../models/upstreamApi.model.js";

// Keep project audit history. Organization deletion removes the entire audit scope.
export async function deleteProjectResources(scope, session) {
    for (const Model of [ApiKey, ApiUsage, Environment, Integration, ProjectMembership, UpstreamApi]) {
        await Model.deleteMany(scope, { session });
    }
}
