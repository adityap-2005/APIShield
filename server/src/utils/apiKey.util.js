import crypto from "crypto";
import { DEFAULT_API_KEY_PREFIX } from "../constants/apiKey.js";

const PUBLIC_KEY_SUFFIX_LENGTH = 4;

export const hashApiKey = (apiKey) => {
    return crypto
        .createHash("sha256")
        .update(apiKey)
        .digest("hex");
};

export const generateApiKey = () => {
    const prefix = DEFAULT_API_KEY_PREFIX;
    const secret =
        crypto
        .randomBytes(32)
        .toString("hex");

    const apiKey = prefix + secret;

    const publicKeyId =
        `${prefix}${secret.slice(0,PUBLIC_KEY_SUFFIX_LENGTH)}`;

    const keyHash = hashApiKey(apiKey);

    return {
        apiKey,
        keyHash,
        publicKeyId
    }
}