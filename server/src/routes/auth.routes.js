import { rateLimit, loginIdentity } from "../middleware/rateLimit.middleware.js";
import express from "express";
import authController from "../controllers/auth.controller.js";
import protect from "../middleware/auth.middleware.js";
import validateOrigin from "../middleware/origin.middleware.js";

const router = express.Router();
const authLimit = rateLimit({ scope: "auth-ip", limit: 60, windowMs: 60000 });
const loginLimit = rateLimit({ scope: "login-account", limit: 15, windowMs: 60000, identify: loginIdentity });

router.post("/register", authLimit, authController.register);

router.post("/login", validateOrigin, authLimit, loginLimit, authController.login);

router.post(
    "/refresh",
    authLimit,
    validateOrigin,
    authController.refresh.bind(authController)
);

router.post(
    "/logout",
    validateOrigin,
    authController.logout.bind(authController)
);

router.post(
    "/logout-all",
    validateOrigin,
    protect,
    authController.logoutAll.bind(authController)
);

// Google OAuth
router.get("/google/start", authLimit, authController.googleStart.bind(authController));
router.post("/google/exchange", authLimit, validateOrigin, authController.googleExchange.bind(authController));

router.get(
    "/google",
    authLimit,
    authController.googleAuth.bind(authController)
);

router.get(
    "/google/callback",
    authLimit,
    authController.googleCallback.bind(authController)
);

router.get("/me", protect, authController.getProfile);

router.get(
    "/verify-email",
    authController.verifyEmail.bind(authController)
);

router.patch(
    "/profile",
    protect,
    authController.updateProfile
);

export default router;

