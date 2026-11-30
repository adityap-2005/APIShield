import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { RateLimitBucket } from "./models/rateLimitBucket.model.js";
import connectDB from "./database/mongodb.js";

try {
    const missing = ["MONGODB_URI", "JWT_SECRET", "FRONTEND_URL"].filter((name) => !process.env[name]);
    if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
    await connectDB();
    await RateLimitBucket.createIndexes();
    const server = app.listen(process.env.PORT || 5000, () => console.log("APIShield listening"));
    server.on("error", (error) => {
        console.error("HTTP server failed", { code: error.code });
        process.exit(1);
    });

    function shutdown() {
        const timeout = setTimeout(() => process.exit(1), 10000);
        timeout.unref();
        server.close(async () => {
            try {
                await mongoose.disconnect();
            } finally {
                clearTimeout(timeout);
            }
        });
    }
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
} catch (error) {
    console.error("APIShield startup failed", { type: error.name, code: error.code });
    process.exit(1);
}
