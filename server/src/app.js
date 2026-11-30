import mongoose from "mongoose";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import trustedOrigins from "./config/origins.js";
import errorHandler from "./middleware/error.middleware.js";

import authRoutes from "./routes/auth.routes.js";
import organizationRoutes from "./routes/organization.routes.js";
import invitationRoutes from "./routes/invitation.routes.js";
import apiKeyRoutes from "./routes/apiKey.routes.js";
import auditLogRoutes from "./routes/auditLog.routes.js";
import analyticsRouter from "./routes/analytics.routes.js";
import integrationRoutes from "./routes/integration.routes.js";
import upstreamApiRoutes from "./routes/upstreamApi.routes.js";
import environmentRoutes from "./routes/environment.routes.js";
import gatewayRoutes from "./routes/gateway.routes.js";

const app = express();
app.disable("x-powered-by");
const trustedProxy = process.env.TRUST_PROXY;
if (trustedProxy && trustedProxy !== "false") {
    app.set("trust proxy", /^\d+$/.test(trustedProxy) ? Number(trustedProxy) : trustedProxy.split(",").map((value) => value.trim()));
}
app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "no-referrer");
    res.set("X-Frame-Options", "DENY");
    next();
});

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || trustedOrigins.has(origin)) {
                return callback(null, true);
            }

            return callback(null, false);
        },
        credentials: true,
        exposedHeaders: ["X-Page", "X-Page-Limit", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "Retry-After"],
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "x-api-key"
        ]
    })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/", (req, res) => {
    res.send("Welcome to APIShield");
});

app.get("/ready", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ success: ready });
});

app.use((req, res, next) => {
    const startTime = Date.now();
    const method = req.method;
    const path = req.path;

    res.on("finish", () => {
        const duration = Date.now() - startTime;

        console.log(
            `${method} ${path} ${res.statusCode} - ${duration}ms`
        );
    });

    next();
});

app.use(
    "/api/v1/auth",
    authRoutes
);

app.use(
    "/api/v1/organizations",
    organizationRoutes
);

app.use(
    "/api/v1/invitations",
    invitationRoutes
);

app.use(
    "/api/v1/organizations/:organizationId/projects/:projectId/api-keys",
    apiKeyRoutes
);

app.use(
    "/api/v1",
    auditLogRoutes
);

app.use(
    "/api/v1",
    analyticsRouter
);

app.use(
    "/api/v1",
    integrationRoutes
);

app.use(
    "/api/v1",
    upstreamApiRoutes
);

app.use(
    "/api/v1",
    gatewayRoutes
);

app.use("/api/v1", environmentRoutes);
app.use((req, res) => res.status(404).json({ success: false, message: "Route not found.", errors: [] }));

app.use(errorHandler);

export default app;