import express from "express";

import { rateLimit } from "../middleware/rateLimit.middleware.js";
import { authenticateApiKey } from "../middleware/apiKeyAuth.middleware.js";
import gatewayController from "../controllers/gateway.controller.js";

const router = express.Router();
const connectionLimit = rateLimit({ scope: "gateway-ip", limit: 600, windowMs: 60000 });
const keyLimit = rateLimit({ scope: "gateway-key", limit: 120, windowMs: 60000, identify: (req) => String(req.apiKeyContext.apiKeyId) });
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function requireSupportedMethod(req, res, next) {
    if (methods.includes(req.method)) return next();
    return res.set("Allow", methods.join(", ")).status(405)
        .json({ success: false, message: "Unsupported gateway method.", errors: [] });
}

router.all(
    "/organizations/:organizationId/projects/:projectId/gateway/upstream/:upstreamApiId",
    requireSupportedMethod,
    connectionLimit,
    authenticateApiKey,
    keyLimit,
    gatewayController.callUpstreamApi
);

export default router;