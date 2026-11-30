import { createHash } from "node:crypto";
import { incrementRateLimit } from "../models/rateLimitBucket.model.js";

function digest(value) {
    return createHash("sha256").update(value).digest("hex");
}

export function rateLimit({ scope, limit, windowMs, identify = (req) => req.ip, increment = incrementRateLimit }) {
    return async (req, res, next) => {
        try {
            const now = Date.now();
            const window = Math.floor(now / windowMs);
            const expiresAt = new Date((window + 1) * windowMs);
            const identity = digest(String(identify(req) || "unknown"));
            const count = await increment(`${scope}:${window}:${identity}`, expiresAt);
            const reset = Math.ceil((expiresAt.getTime() - now) / 1000);
            res.set("RateLimit-Limit", String(limit));
            res.set("RateLimit-Remaining", String(Math.max(0, limit - count)));
            res.set("RateLimit-Reset", String(reset));
            if (count > limit) {
                return res.set("Retry-After", String(reset)).status(429)
                    .json({ success: false, message: "Too many requests. Try again shortly.", errors: [] });
            }
            return next();
        } catch (error) {
            return next(error);
        }
    };
}

export function loginIdentity(req) {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return email || req.ip;
}
