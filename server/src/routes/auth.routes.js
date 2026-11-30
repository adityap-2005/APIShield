import express from "express";
import authController from "../controllers/auth.controller.js";
import protect from "../middleware/auth.middleware.js";
import validateOrigin from "../middleware/origin.middleware.js";

const router = express.Router();

router.post("/register", authController.register);

router.post("/login", validateOrigin, authController.login);

router.post(
    "/refresh",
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
router.get(
    "/google",
    authController.googleAuth.bind(authController)
);

router.get(
    "/google/callback",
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

