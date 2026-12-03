import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import { removeLegacyEnvironmentData } from "./remove-legacy-environments.js";

async function availablePort() {
    const probe = createServer();
    await new Promise((resolve, reject) => probe.once("error", reject).listen(0, "127.0.0.1", resolve));
    const { port } = probe.address();
    await new Promise((resolve) => probe.close(resolve));
    return port;
}

const runBrowser = process.argv.includes("--browser");
const origin = runBrowser ? `http://127.0.0.1:${await availablePort()}` : "http://localhost:5173";
process.env.FRONTEND_URL = origin;
process.env.NODE_ENV = "test";
process.env.GOOGLE_CLIENT_ID = "local-oauth-test";
process.env.GOOGLE_CALLBACK_URL = "http://localhost:5000/api/v1/auth/google/callback";
process.env.JWT_SECRET = "local-integration-verification-only";
process.env.RESEND_API_KEY = "local-unused-verification-placeholder";

const port = await availablePort();

const tempRoot = resolve(tmpdir());
const directory = resolve(await mkdtemp(join(tempRoot, "apishield-verify-")));
process.env.DOTENV_CONFIG_PATH = join(directory, "unused.env");
const mongod = spawn("mongod", [
    "--bind_ip", "127.0.0.1", "--port", String(port),
    "--dbpath", directory, "--replSet", "local_verify",
    "--logpath", join(directory, "mongod.log")
], { stdio: "ignore", windowsHide: true });
const stopped = new Promise((resolve) => mongod.once("close", resolve));
let processError;
mongod.on("error", (error) => { processError = error; });

let server;
try {
    const url = `mongodb://127.0.0.1:${port}/apishield_verify?directConnection=true`;
    await mongoose.connect(url, { serverSelectionTimeoutMS: 10000 });
    await mongoose.connection.db.admin().command({
        replSetInitiate: { _id: "local_verify", members: [{ _id: 0, host: `127.0.0.1:${port}` }] }
    });
    for (let attempt = 0; attempt < 80; attempt += 1) {
        if ((await mongoose.connection.db.admin().command({ hello: 1 })).isWritablePrimary) break;
        await delay(250);
    }

    const { RateLimitBucket, incrementRateLimit } = await import("../src/models/rateLimitBucket.model.js");
    await RateLimitBucket.createIndexes();
    const counts = await Promise.all(Array.from({ length: 16 }, () =>
        incrementRateLimit("verification-only", new Date(Date.now() + 60000))
    ));
    assert.deepEqual(counts.sort((left, right) => left - right), Array.from({ length: 16 }, (_, index) => index + 1));
    const { default: app } = await import("../src/app.js");
    const { default: User } = await import("../src/models/user.model.js");
    const { default: Organization } = await import("../src/models/organization.model.js");
    const { default: Project } = await import("../src/models/project.model.js");
    const { default: Membership } = await import("../src/models/membership.model.js");
    const { default: ProjectMembership } = await import("../src/models/projectMembership.model.js");
    const { default: Integration } = await import("../src/models/integration.model.js");
    const { default: ApiUsage } = await import("../src/models/apiUsage.model.js");
    const { default: emailService } = await import("../src/services/email.service.js");
    emailService.sendVerificationEmail = async () => {};
    const user = await User.create({ name: "Local verifier", email: "verify@example.test", password: "Local test password!" });
    const org = await Organization.create({ name: "Verify", slug: "verify", createdBy: user._id });
    const membership = await Membership.create({ userId: user._id, organizationId: org._id, role: "OWNER", status: "ACTIVE" });
    const project = await Project.create({ organizationId: org._id, name: "Verify", slug: "verify", createdBy: user._id, updatedBy: user._id });
    await ProjectMembership.create({ organizationId: org._id, projectId: project._id, membershipId: membership._id, addedBy: user._id, role: "PROJECT_ADMIN" });
    const integration = await Integration.create({ organizationId: org._id, projectId: project._id, name: "Verify", createdBy: user._id });
    const scope = `/organizations/${org._id}/projects/${project._id}`;

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/v1`;
    const cookie = (response) => response.headers.getSetCookie()[0]?.split(";")[0];
    const send = (path, { method = "GET", body, token, session, apiKey, requestOrigin = origin } = {}) =>
        fetch(base + path, {
            method,
            redirect: "manual",
            headers: {
                Origin: requestOrigin,
                ...(body && { "Content-Type": "application/json" }),
                ...(token && { Authorization: `Bearer ${token}` }),
                ...(session && { Cookie: session }),
                ...(apiKey && { "x-api-key": apiKey })
            },
            body: body ? JSON.stringify(body) : undefined
        });

    const oauthStart = await send("/auth/google");
    assert.equal(oauthStart.status, 302);
    assert.match(oauthStart.headers.getSetCookie()[0], /SameSite=Lax/i);
    const oauthState = new URL(oauthStart.headers.get("location")).searchParams.get("state");
    const oauthCallback = `/auth/google/callback?state=${encodeURIComponent(oauthState)}`;
    assert.equal((await send(oauthCallback)).status, 401);
    const validatedCallback = await send(oauthCallback, { session: cookie(oauthStart) });
    assert.equal(validatedCallback.status, 400);
    assert.equal((await validatedCallback.json()).message, "Google authorization code missing.");

    const { default: authService } = await import("../src/services/auth.service.js");
    const originalGoogleLogin = authService.loginWithGoogle;
    authService.loginWithGoogle = async (code) => {
        assert.equal(code, "local-provider-code");
        return { user: { _id: user._id }, ...await authService.createSession(user._id) };
    };
    try {
        const start = await send("/auth/google/start");
        assert.equal(start.status, 302);
        assert.match(start.headers.getSetCookie()[0], /SameSite=Lax/i);
        const state = new URL(start.headers.get("location")).searchParams.get("state");
        const code = "local-provider-code";
        const callback = await send(`/auth/google/callback?${new URLSearchParams({ state, code })}`);
        assert.equal(callback.status, 302);
        assert.equal(callback.headers.getSetCookie().length, 0);
        const target = new URL(callback.headers.get("location"));
        assert.equal(target.origin, origin);
        assert.equal(target.pathname, "/oauth/callback");
        assert.equal(target.search, "");
        assert.equal(new URLSearchParams(target.hash.slice(1)).get("code"), code);
        const exchangeOptions = { method: "POST", body: { state, code } };
        assert.equal((await send("/auth/google/exchange", exchangeOptions)).status, 401);
        assert.equal((await send("/auth/google/exchange", { ...exchangeOptions, session: cookie(start), requestOrigin: "https://untrusted.example.test" })).status, 403);
        const exchanged = await send("/auth/google/exchange", { ...exchangeOptions, session: cookie(start) });
        assert.equal(exchanged.status, 200);
        const refreshCookie = exchanged.headers.getSetCookie().find((header) => header.startsWith("refreshToken="));
        assert.match(refreshCookie, /HttpOnly; SameSite=Lax/i);
        const refreshedOAuth = await send("/auth/refresh", { method: "POST", session: refreshCookie.split(";")[0] });
        assert.equal(refreshedOAuth.status, 200);
        assert.equal((await send("/auth/me", { token: (await refreshedOAuth.json()).accessToken })).status, 200);
    } finally {
        authService.loginWithGoogle = originalGoogleLogin;
    }

    assert.equal((await fetch(base.replace(/\/api\/v1$/, "/ready"))).status, 200);

    const credentials = { email: user.email, password: "Local test password!" };
    const denied = await send("/auth/login", { method: "POST", body: credentials, requestOrigin: "https://untrusted.example.test" });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
    const login = await send("/auth/login", { method: "POST", body: credentials });
    assert.equal(login.status, 200, login.ok ? undefined : await login.clone().text());
    assert.equal(login.headers.get("access-control-allow-origin"), origin);
    assert.equal(login.headers.get("ratelimit-limit"), "15");
    assert.match(login.headers.getSetCookie()[0], /HttpOnly/i);
    const initialToken = (await login.json()).accessToken;
    const firstCookie = cookie(login);
    const refreshed = await send("/auth/refresh", { method: "POST", session: firstCookie });
    assert.equal(refreshed.status, 200, refreshed.ok ? undefined : await refreshed.clone().text());
    const token = (await refreshed.json()).accessToken;
    assert.equal((await send("/auth/refresh", { method: "POST", session: firstCookie })).status, 409);
    assert.equal((await send("/auth/me", { token })).status, 200);

    const invitationsPath = `/organizations/${org._id}/invitations`;
    const invitations = await Promise.all([0, 1].map(() => send(invitationsPath, {
        method: "POST", token, body: { email: "invited@example.test", role: "DEVELOPER" }
    })));
    assert.deepEqual(invitations.map((response) => response.status).sort(), [201, 409]);
    const firstInvitePage = await send(`${invitationsPath}?limit=1`, { token });
    assert.equal(firstInvitePage.status, 200);
    assert.equal(firstInvitePage.headers.get("X-Page-Limit"), "1");
    const { data: pendingInvitations } = await firstInvitePage.json();
    assert.equal(pendingInvitations.length, 1);
    const nextInvitePage = await send(`${invitationsPath}?limit=1&page=2`, { token });
    assert.equal((await nextInvitePage.json()).data.length, 0);
    const acceptPath = `/invitations/${pendingInvitations[0]._id}/accept`;
    assert.equal((await send(acceptPath, { method: "POST", token })).status, 403);
    const invitee = { name: "Invited tester", email: "invited@example.test", password: "Local invitee password!" };
    assert.equal((await send("/auth/register", { method: "POST", body: invitee })).status, 201);
    const inviteeLogin = await send("/auth/login", { method: "POST", body: invitee });
    assert.equal(inviteeLogin.status, 200);
    const inviteeToken = (await inviteeLogin.json()).accessToken;
    assert.equal((await send(acceptPath, { method: "POST", token: inviteeToken })).status, 200);
    assert.equal((await send(acceptPath, { method: "POST", token: inviteeToken })).status, 409);
    const joined = await send("/organizations", { token: inviteeToken });
    assert.equal(joined.status, 200);
    assert.ok((await joined.json()).data.some((item) => item._id === String(org._id)));
    assert.equal((await send(`${scope}/api-keys`, { token: inviteeToken })).status, 403);
    assert.equal((await send(`${scope}/leave`, { method: "DELETE", token })).status, 409);
    assert.equal((await send(`/organizations/${org._id}/audit-logs?limit=1000`, { token })).status, 400);

    assert.equal((await send(`${scope}/integrations/${integration._id}/environments`, { token })).status, 404);
    const createdUpstream = await send(`${scope}/integrations/${integration._id}/upstream-apis`, {
        method: "POST", token,
        body: { name: "Local upstream", baseUrl: "https://example.test", path: "/" }
    });
    assert.equal(createdUpstream.status, 201, createdUpstream.ok ? undefined : await createdUpstream.clone().text());
    const upstreamId = (await createdUpstream.json()).data._id;
    const createdKey = await send(`${scope}/api-keys`, { method: "POST", token, body: { name: "Verify key" } });
    assert.equal(createdKey.status, 201, createdKey.ok ? undefined : await createdKey.clone().text());
    const { apiKey, apiKeyDetails } = (await createdKey.json()).data;
    assert.match(apiKey, /^aps_/);
    assert.equal(Object.hasOwn(apiKeyDetails, "environmentId"), false);
    assert.equal((await send(`${scope}/api-keys/${apiKeyDetails._id}`, { method: "DELETE", token })).status, 409);
    const sample = await ApiUsage.create({
        organizationId: org._id, projectId: project._id, upstreamApiId: upstreamId,
        apiKeyId: apiKeyDetails._id, method: "GET", endpoint: "upstream",
        statusCode: 201, responseTime: 42
    });
    const analytics = await send(`/organizations/${org._id}/analytics?method=GET&outcome=SUCCESS`, { token });
    assert.equal(analytics.status, 200, analytics.ok ? undefined : await analytics.clone().text());
    const { data } = await analytics.json();
    assert.equal(data.topEndpoints[0].p95Latency, 42);
    assert.equal(Object.hasOwn(data, "requestsByEnvironment"), false);
    const { default: gatewayService } = await import("../src/services/gateway.service.js");
    gatewayService.callUpstreamApi = async () => ({ status: 200, data: { fixture: true } });
    const gatewayPath = `${scope}/gateway/upstream/${upstreamId}`;
    assert.equal((await send(gatewayPath, { apiKey })).status, 200);

    const lifecyclePath = `${scope}/api-keys`;
    const lifecycle = await send(lifecyclePath, { method: "POST", token, body: { name: "Lifecycle key" } });
    assert.equal(lifecycle.status, 201);
    const { data: issued } = await lifecycle.json();
    const keyPath = `${lifecyclePath}/${issued.apiKeyDetails._id}`;
    const rotated = await send(`${keyPath}/rotate`, { method: "POST", token });
    assert.equal(rotated.status, 200);
    const { data: changed } = await rotated.json();
    assert.equal(changed.apiKeyDetails._id, issued.apiKeyDetails._id);
    assert.equal((await send(gatewayPath, { apiKey: issued.apiKey })).status, 401);
    assert.equal((await send(gatewayPath, { apiKey: changed.apiKey })).status, 200);
    const otherProject = await send(`/organizations/${org._id}/projects`, { method: "POST", token, body: { name: "Isolated project" } });
    assert.equal(otherProject.status, 201);
    const otherProjectId = (await otherProject.json()).data._id;
    assert.equal((await send(gatewayPath.replace(String(project._id), otherProjectId), { apiKey: changed.apiKey })).status, 403);
    assert.equal((await send(`${keyPath}/revoke`, { method: "POST", token })).status, 200);
    assert.equal((await send(gatewayPath, { apiKey: changed.apiKey })).status, 401);
    assert.equal((await send(`${keyPath}/rotate`, { method: "POST", token })).status, 400);
    assert.equal((await send(`${keyPath}/archive`, { method: "POST", token })).status, 200);
    assert.equal((await send(`${keyPath}/archive`, { method: "POST", token })).status, 200);
    assert.equal((await send(keyPath, { method: "DELETE", token })).status, 200);
    assert.equal((await send(keyPath, { token })).status, 404);

    const replacement = await send(`${scope}/api-keys`, { method: "POST", token, body: { name: "Project key" } });
    assert.equal(replacement.status, 201);
    const replacementKey = (await replacement.json()).data.apiKey;
    const db = mongoose.connection.db;
    const legacy = db.collection("environments");
    const { insertedId: environmentId } = await legacy.insertOne({ status: "ACTIVE" });
    const { insertedId: disabledId } = await legacy.insertOne({ status: "DISABLED" });
    const upstreams = db.collection("upstreamapis");
    await upstreams.createIndex({ environmentId: 1, name: 1 }, { unique: true });
    const { insertedId: retiredUpstreamId } = await upstreams.insertOne({
        organizationId: org._id, projectId: project._id, integrationId: new mongoose.Types.ObjectId(),
        name: "Renamed upstream", status: "ACTIVE", environmentId: disabledId
    });
    await db.collection("apikeys").updateOne({ _id: new mongoose.Types.ObjectId(apiKeyDetails._id) }, { $set: { environmentId } });
    await upstreams.updateOne({ _id: new mongoose.Types.ObjectId(upstreamId) }, { $set: { environmentId } });
    await db.collection("apiusages").updateOne({ _id: sample._id }, { $set: { environmentId } });
    const updatedUpstream = await send(`${scope}/integrations/${integration._id}/upstream-apis/${upstreamId}`, {
        method: "PATCH", token, body: { name: "Renamed upstream" }
    });
    assert.equal(updatedUpstream.status, 200);
    assert.equal(Object.hasOwn((await updatedUpstream.json()).data, "environmentId"), false);
    const summary = { keysToRevoke: 1, upstreamsToMigrate: 2, usageToMigrate: 1, environmentsToRemove: 2 };
    assert.deepEqual(await removeLegacyEnvironmentData(mongoose.connection), summary);
    assert.equal(await legacy.countDocuments(), 2);
    assert.equal((await send(gatewayPath, { apiKey })).status, 401);
    assert.deepEqual(await removeLegacyEnvironmentData(mongoose.connection, { apply: true }), summary);
    assert.deepEqual(await db.listCollections({ name: "environments" }).toArray(), []);
    assert.equal(Object.hasOwn(await db.collection("apiusages").findOne({ _id: sample._id }), "environmentId"), false);
    assert.equal((await upstreams.findOne({ _id: retiredUpstreamId })).status, "REVOKED");
    assert.equal((await upstreams.indexes()).some((index) => Object.hasOwn(index.key, "environmentId")), false);
    assert.equal((await send(gatewayPath, { apiKey })).status, 401);
    assert.equal((await send(gatewayPath, { apiKey: replacementKey })).status, 200);
    assert.equal((await send(scope, { method: "DELETE", token })).status, 200);
    assert.equal(await ApiUsage.countDocuments({ projectId: project._id }), 0);
    assert.equal(await Integration.countDocuments({ projectId: project._id }), 0);
    assert.equal((await send(gatewayPath, { apiKey: replacementKey })).status, 401);

    assert.equal((await send("/auth/logout", { method: "POST", session: cookie(refreshed) })).status, 200);
    assert.equal((await send("/auth/me", { token })).status, 401);
    assert.equal((await send("/auth/me", { token: initialToken })).status, 401);
    const second = await send("/auth/login", { method: "POST", body: credentials });
    const third = await send("/auth/login", { method: "POST", body: credentials });
    assert.equal(second.status, 200);
    assert.equal(third.status, 200);
    const secondToken = (await second.json()).accessToken;
    const thirdToken = (await third.json()).accessToken;
    assert.equal((await send(`/organizations/${org._id}`, { method: "DELETE", token: secondToken })).status, 200);
    assert.equal(await Organization.exists({ _id: org._id }), null);
    assert.equal((await send("/auth/logout-all", { method: "POST", token: secondToken })).status, 200);
    assert.equal((await send("/auth/me", { token: thirdToken })).status, 401);
    assert.equal((await send("/auth/refresh", { method: "POST", session: cookie(third) })).status, 401);
    console.log("Local integration verified: CORS, sessions, project keys, upstream calls, analytics, legacy cleanup, and project cascade.");
    if (runBrowser) {
        const { verifyBrowserJourneys } = await import("../../client/scripts/verify-browser.js");
        await verifyBrowserJourneys({ origin, backend: new URL(base).origin });
    }
} catch (error) {
    throw processError || error;
} finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    mongod.kill();
    await stopped;
    if (dirname(directory) === tempRoot && basename(directory).startsWith("apishield-verify-")) {
        await rm(directory, { recursive: true, force: true });
    }
}
