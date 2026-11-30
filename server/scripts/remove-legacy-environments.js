import mongoose from "mongoose";
import { pathToFileURL } from "node:url";

export async function removeLegacyEnvironmentData(connection, { apply = false } = {}) {
    const db = connection.db;
    const keys = db.collection("apikeys");
    const upstreams = db.collection("upstreamapis");
    const usage = db.collection("apiusages");
    const legacy = db.collection("environments");
    const scoped = { environmentId: { $ne: null } };
    const fieldPresent = { environmentId: { $exists: true } };

    const [keysToRevoke, upstreamsToMigrate, usageToMigrate, environmentsToRemove] = await Promise.all([
        keys.countDocuments({ ...scoped, status: "ACTIVE" }),
        upstreams.countDocuments(fieldPresent),
        usage.countDocuments(fieldPresent),
        legacy.countDocuments()
    ]);
    const summary = { keysToRevoke, upstreamsToMigrate, usageToMigrate, environmentsToRemove };
    if (!apply) return summary;

    for (const collection of [upstreams, keys, usage]) {
        const indexes = await collection.indexes().catch((error) => {
            if (error.code === 26) return [];
            throw error;
        });
        const legacyIndexes = indexes.filter((index) => Object.hasOwn(index.key, "environmentId"));
        if (collection === upstreams && legacyIndexes.some((index) => index.unique)) {
            await upstreams.createIndex({ integrationId: 1, name: 1 }, { unique: true });
        }
        // The legacy unique index treats every removed scope as the same null value.
        for (const index of legacyIndexes) await collection.dropIndex(index.name);
    }

    await connection.transaction(async (session) => {
        const activeIds = await legacy.distinct("_id", { status: "ACTIVE" }, { session });
        await keys.updateMany(
            { ...scoped, status: "ACTIVE" },
            { $set: { status: "REVOKED", revokedAt: new Date() }, $inc: { __v: 1 } },
            { session }
        );
        await upstreams.updateMany(
            { environmentId: { $exists: true, $ne: null, $nin: activeIds }, status: "ACTIVE" },
            { $set: { status: "REVOKED" } },
            { session }
        );
        for (const collection of [keys, upstreams, usage]) {
            await collection.updateMany(fieldPresent, { $unset: { environmentId: "" } }, { session });
        }
    });

    await legacy.drop().catch((error) => {
        if (error.code !== 26) throw error;
    });
    return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await import("dotenv/config");
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== "--apply")) throw new Error("Usage: node scripts/remove-legacy-environments.js [--apply]");
    if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
    const apply = args[0] === "--apply";
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        const summary = await removeLegacyEnvironmentData(mongoose.connection, { apply });
        console.log(apply ? "Migration applied" : "Dry run", summary);
    } catch (error) {
        console.error("Migration failed", { type: error.name, code: error.code });
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}
