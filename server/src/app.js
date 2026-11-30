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

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || trustedOrigins.has(origin)) {
                return callback(null, true);
            }

            return callback(null, false);
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "x-api-key"
        ]
    })
);

app.use(express.json());
app.use(cookieParser());

app.get("/", (req, res) => {
    res.send("Welcome to APIShield");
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

app.use(errorHandler);

export default app;