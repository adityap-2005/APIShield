import { lookup } from "node:dns";
import { BlockList, isIP } from "node:net";
import ApiError from "./ApiError.js";

const blocked = new BlockList();
for (const [address, prefix] of [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
    ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
    ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
    ["203.0.113.0", 24], ["224.0.0.0", 3]
]) blocked.addSubnet(address, prefix, "ipv4");
blocked.addSubnet("2001::", 23, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");

function isPublic(address, family) {
    if (family === 4) return !blocked.check(address, "ipv4");
    return family === 6 && publicIpv6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

export function upstreamUrl(base, path, authentication) {
    let url;
    try {
        if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
            throw new Error("Invalid path");
        }
        const root = new URL(base);
        if (root.search || root.hash) throw new Error("Invalid base URL");
        url = new URL(root.href.replace(/\/$/, "") + path);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hash ||
            (authentication && authentication !== "NONE" && url.protocol !== "https:")) {
            throw new Error("Invalid protocol or credentials");
        }
    } catch {
        throw new ApiError(400, "Use a public HTTP(S) upstream URL and a valid path. Credentials require HTTPS.");
    }

    const address = url.hostname.replace(/^\[|\]$/g, "");
    const family = isIP(address);
    if (family && !isPublic(address, family)) throw new ApiError(400, "Upstream address is not public.");
    return url.href;
}

export function publicLookup(hostname, options, callback) {
    lookup(hostname, { ...options, all: true }, (error, records) => {
        if (error) return callback(error);
        if (!records.length || records.some(({ address, family }) => !isPublic(address, family))) {
            return callback(new Error("Upstream DNS must resolve to public addresses."));
        }
        if (options.all) return callback(null, records);
        return callback(null, records[0].address, records[0].family);
    });
}
