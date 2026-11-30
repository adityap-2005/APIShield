import { validateHeaderName, validateHeaderValue } from "node:http";
import { upstreamUrl } from "./upstreamUrl.js";
import ApiError from "./ApiError.js";

const types = new Set(["NONE", "API_KEY_QUERY", "API_KEY_HEADER", "BEARER_TOKEN"]);
const reservedHeaders = new Set([
    "host", "connection", "content-length", "transfer-encoding", "upgrade",
    "cookie", "set-cookie", "forwarded", "te", "trailer", "keep-alive", "expect"
]);

export function validateUpstreamConfig({ baseUrl, path, authentication, credential, hasCredential = false }) {
    const type = authentication?.type;
    if (!types.has(type)) throw new ApiError(400, "Invalid upstream authentication type.");
    upstreamUrl(baseUrl, path, type);
    if (type === "NONE") return;
    if (credential !== undefined && (typeof credential !== "string" || !credential.trim())) {
        throw new ApiError(400, "Upstream credential must be a nonempty string.");
    }
    if (credential === undefined && !hasCredential) throw new ApiError(400, "Upstream credential is required.");

    if (type === "API_KEY_HEADER" || type === "API_KEY_QUERY") {
        const keyName = authentication.keyName;
        if (typeof keyName !== "string" || !keyName.trim() || keyName.length > 100) {
            throw new ApiError(400, "Valid authentication key name is required.");
        }
        if (type === "API_KEY_HEADER") {
            const name = keyName.toLowerCase();
            try {
                validateHeaderName(keyName);
                if (reservedHeaders.has(name) || /^(?:proxy-|x-forwarded-)/.test(name)) throw new Error("Reserved header");
                if (credential !== undefined) validateHeaderValue(keyName, credential);
            } catch {
                throw new ApiError(400, "Invalid upstream authentication header.");
            }
        }
    } else if (type === "BEARER_TOKEN" && credential !== undefined) {
        try {
            validateHeaderValue("Authorization", credential);
        } catch {
            throw new ApiError(400, "Invalid upstream bearer credential.");
        }
    }
}
