import assert from "node:assert/strict";
import { test } from "node:test";
import { publicLookup, upstreamUrl } from "../src/utils/upstreamUrl.js";
import { validateUpstreamConfig } from "../src/utils/upstreamConfig.js";
import { rateLimit } from "../src/middleware/rateLimit.middleware.js";

test("gateway validates public addresses and requires HTTPS for credentials", async () => {
    assert.equal(upstreamUrl("https://example.com", "/v1", "BEARER_TOKEN"), "https://example.com/v1");
    for (const destination of ["http://127.0.0.1", "http://[::1]", "http://[::ffff:192.168.0.2]", "http://169.254.169.254"]) {
        assert.throws(() => upstreamUrl(destination, "/", "NONE"), { statusCode: 400 });
    }
    assert.throws(() => upstreamUrl("http://example.com", "/", "BEARER_TOKEN"), { statusCode: 400 });
    await assert.rejects(new Promise((resolve, reject) => {
        publicLookup("localhost", { all: true }, (error, records) => error ? reject(error) : resolve(records));
    }), /public addresses/);
});

test("upstream credentials require valid, non-reserved header names", () => {
    const base = { baseUrl: "https://example.com", path: "/", credential: "synthetic-value" };
    assert.doesNotThrow(() => validateUpstreamConfig({
        ...base, authentication: { type: "API_KEY_HEADER", keyName: "X-Provider-Key" }
    }));
    assert.throws(() => validateUpstreamConfig({
        ...base, authentication: { type: "API_KEY_HEADER", keyName: "Host" }
    }), { statusCode: 400 });
});

test("rate limits share one quota across middleware instances and separate identities", async () => {
    const shared = new Map();
    const increment = async (key) => {
        const count = (shared.get(key) || 0) + 1;
        shared.set(key, count);
        return count;
    };
    const options = { scope: "test", limit: 1, windowMs: 3600000, increment };
    const firstInstance = rateLimit(options);
    const secondInstance = rateLimit(options);
    async function request(limiter, ip) {
        const headers = new Map();
        let status = 200;
        const response = {
            set(key, value) { headers.set(key, value); return this; },
            status(value) { status = value; return this; },
            json() { return this; }
        };
        await limiter({ ip }, response, () => {});
        return { status, headers };
    }
    assert.equal((await request(firstInstance, "first")).status, 200);
    const blocked = await request(secondInstance, "first");
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("Retry-After")) > 0);
    assert.equal((await request(secondInstance, "second")).status, 200);
});
