import crypto from "crypto";
import authService from "../services/auth.service.js";
import ApiError from "../utils/ApiError.js";
import { serializeUser } from "../serializers/user.serializer.js";

const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000
};

// Google's authorization response is a top-level GET navigation.
const googleStateCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth/google"
};

const firstPartyRefreshCookieOptions = { ...refreshCookieOptions, sameSite: "lax" };
const firstPartyState = /^app_[a-f0-9]{64}$/;

function validGoogleState(state, storedState, pattern) {
    return typeof state === "string" && typeof storedState === "string" &&
        pattern.test(state) && pattern.test(storedState) &&
        crypto.timingSafeEqual(Buffer.from(state), Buffer.from(storedState));
}

class AuthController {
    async register(req, res, next) {
        try {
            const user = await authService.register(req.body);

            return res.status(201).json({
                success: true,
                message: "User registered successfully",
                data: user,
            });
        } catch (error) {
            next(error);
        }
    }

    async login(req, res, next) {
        try {
            const { user, accessToken, refreshToken } =
                await authService.login(req.body);

            res.cookie("refreshToken", refreshToken, refreshCookieOptions);

            return res.status(200).json({
                success: true,
                message: "Login successful",
                accessToken,
                data: user
            });
        } catch (error) {
            next(error);
        }
    }

    async refresh(req, res, next) {
        try {
            const refreshToken = req.cookies.refreshToken;

            if (!refreshToken) {
                throw new ApiError(401, "Refresh token missing.");
            }

            const { accessToken, refreshToken: newRefreshToken } =
                await authService.refreshAccessToken(refreshToken);

            res.cookie("refreshToken", newRefreshToken, refreshCookieOptions);

            return res.status(200).json({
                success: true,
                message: "Token refreshed successfully.",
                accessToken
            });
        } catch (error) {
            next(error);
        }
    }

    async logout(req, res, next) {
        try {
            await authService.logout(req.cookies.refreshToken);

            const { maxAge, ...clearOptions } = refreshCookieOptions;
            res.clearCookie("refreshToken", clearOptions);

            return res.status(200).json({
                success: true,
                message: "Logout successful."
            });
        } catch (error) {
            next(error);
        }
    }

    async logoutAll(req, res, next) {
        try {
            await authService.logoutAll(req.user._id);

            const { maxAge, ...clearOptions } = refreshCookieOptions;
            res.clearCookie("refreshToken", clearOptions);

            return res.status(200).json({
                success: true,
                message: "Logged out from all devices."
            });
        } catch (error) {
            next(error);
        }
    }

    async googleAuth(req, res, next) {
        try {
            const state = crypto.randomBytes(32).toString("hex");

            res.cookie("googleOAuthState", state, {
                ...googleStateCookieOptions,
                maxAge: 10 * 60 * 1000
            });

            const authUrl = await authService.getGoogleAuthUrl(state);

            return res.redirect(authUrl);
        } catch (error) {
            next(error);
        }
    }

    async googleStart(req, res, next) {
        try {
            const state = `app_${crypto.randomBytes(32).toString("hex")}`;
            const authUrl = await authService.getGoogleAuthUrl(state);
            res.set("Cache-Control", "no-store");
            res.cookie("googleOAuthState", state, { ...googleStateCookieOptions, maxAge: 10 * 60 * 1000 });
            return res.redirect(authUrl);
        } catch (error) {
            next(error);
        }
    }

    async googleExchange(req, res, next) {
        try {
            const { code, state } = req.body ?? {};
            res.set("Cache-Control", "no-store");
            if (!validGoogleState(state, req.cookies.googleOAuthState, firstPartyState)) {
                throw new ApiError(401, "Invalid OAuth state.");
            }
            res.clearCookie("googleOAuthState", googleStateCookieOptions);
            if (typeof code !== "string" || !code) {
                throw new ApiError(400, "Google authorization code missing.");
            }
            const { user, accessToken, refreshToken } = await authService.loginWithGoogle(code);
            res.cookie("refreshToken", refreshToken, firstPartyRefreshCookieOptions);
            return res.json({ success: true, accessToken, data: user });
        } catch (error) {
            next(error);
        }
    }

    async googleCallback(req, res, next) {
        try {
            const { code, state, error: googleError } = req.query;
            const storedState = req.cookies.googleOAuthState;

            if (googleError) {
                return res.redirect(
                    `${process.env.FRONTEND_URL}/oauth/callback?error=google_auth_failed`
                );
            }

            // Google still returns to the registered backend URL. Only the browser
            // that holds the first-party state cookie can exchange the relayed code.
            if (typeof state === "string" && firstPartyState.test(state)) {
                if (typeof code !== "string" || !code) {
                    throw new ApiError(400, "Google authorization code missing.");
                }
                const target = new URL("/oauth/callback", process.env.FRONTEND_URL);
                target.hash = new URLSearchParams({ code, state }).toString();
                res.set("Cache-Control", "no-store");
                return res.redirect(target.toString());
            }

            // Validate OAuth state
            if (!validGoogleState(state, storedState, /^[a-f0-9]{64}$/)) {
                throw new ApiError(401, "Invalid OAuth state.");
            }

            // Clear temporary state cookie
            res.clearCookie("googleOAuthState", googleStateCookieOptions);

            if (!code || typeof code !== "string") {
                throw new ApiError(400, "Google authorization code missing.");
            }

            const { refreshToken } = await authService.loginWithGoogle(code);

            // Set refresh token cookie
            res.cookie("refreshToken", refreshToken, refreshCookieOptions);

            // Redirect to frontend OAuth callback page
            return res.redirect(
                `${process.env.FRONTEND_URL}/oauth/callback`
            );

        } catch (error) {
            next(error);
        }
    }

    async getProfile(req, res) {
        return res.status(200).json({
            success: true,
            message: "Profile fetched successfully",
            data: serializeUser(req.user)
        });
    }

    async verifyEmail(req, res, next) {
        try {
            const { token } = req.query;

            const result = await authService.verifyEmail(token);

            return res.status(200).json({
                success: true,
                message: result.message
            });
        } catch (error) {
            next(error);
        }
    }

    async updateProfile(req, res, next) {
        try {
            const { name } = req.body;

            const user =
                await authService.updateProfile(
                    req.user._id,
                    name
                );

            return res.status(200).json({
                success: true,
                message: "Profile updated successfully",
                data: user
            });
        } catch (error) {
            next(error);
        }
    }
}

const authController = new AuthController();

export default authController;
