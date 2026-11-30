import mongoose from "mongoose";
import User from "../models/user.model.js";
import Session from "../models/session.model.js";
import crypto from "crypto";
import {
    generateAccessToken,
    generateRefreshToken,
    hashRefreshToken
} from "../utils/token.js";

import ApiError from "../utils/ApiError.js";
import { generateEmailVerificationToken } from "../utils/emailVerification.js";
import emailService from "./email.service.js";
import googleOAuthClient from "../config/googleOAuth.js";

import { ACCOUNT_STATUS } from "../constants/accountStatus.js";

import { serializeUser } from "../serializers/user.serializer.js";

class AuthService {
    async register(userData) {
        const { name, email, password } = userData;

        if (typeof name !== "string" || !name.trim()) {
            throw new ApiError(400, "Valid name is required.");
        }

        if (typeof email !== "string" || !email.trim()) {
            throw new ApiError(400, "Valid email is required.");
        }

        if (typeof password !== "string" || !password) {
            throw new ApiError(400, "Password is required.");
        }

        if (password.length < 8) {
            throw new ApiError(
                400,
                "Password must be at least 8 characters."
            );
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            throw new ApiError(
                400,
                "Password cannot exceed 72 bytes."
            );
        }

        const normalizedEmail =
            email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            throw new ApiError(
                409,
                "User already exists with this email."
            );
        }

        const {
            rawToken,
            tokenHash,
            tokenExpiry
        } = generateEmailVerificationToken();

        const user = await User.create({
            name,
            email: normalizedEmail,
            password,
            isVerified: false,
            verificationTokenHash: tokenHash,
            verificationTokenExpiry: tokenExpiry
        });

        await emailService.sendVerificationEmail(
            normalizedEmail,
            rawToken
        );

        return serializeUser(user);
    }

    async login(loginData) {
        if (
            !loginData ||
            typeof loginData !== "object" ||
            Array.isArray(loginData)
        ) {
            throw new ApiError(400, "Invalid login data.");
        }

        const { email, password } = loginData;

        if (typeof email !== "string" || !email.trim()) {
            throw new ApiError(400, "Valid email is required.");
        }

        if (typeof password !== "string" || !password) {
            throw new ApiError(400, "Password is required.");
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            throw new ApiError(400, "Invalid email address.");
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            throw new ApiError(400, "Password cannot exceed 72 bytes.");
        }

        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (!user) {
            throw new ApiError(401, "Invalid email or password.");
        }

        if (user.status !== ACCOUNT_STATUS.ACTIVE) {
            throw new ApiError(403, "Your account is inactive.");
        }

        if (!user.password) {
            throw new ApiError(
                401,
                "This account uses social login. Please sign in with your provider."
            );
        }

        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            throw new ApiError(401, "Invalid email or password.");
        }

        const { accessToken, refreshToken } =
            await this.createSession(user._id);

        return {
            user: serializeUser(user),
            accessToken,
            refreshToken
        };
    }

    async createSession(userId) {
        const refreshToken = generateRefreshToken();

        const tokenHash = hashRefreshToken(refreshToken);

        const familyId = crypto.randomUUID();
        const accessToken = generateAccessToken(userId, familyId);

        const refreshTokenExpiry = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        );

        await Session.create({
            user: userId,
            tokenHash,
            familyId,
            expiresAt: refreshTokenExpiry
        });

        return {
            accessToken,
            refreshToken
        };
    }

    async refreshAccessToken(refreshToken) {
        const tokenHash = hashRefreshToken(refreshToken);

        const session = await Session.findOne({
            tokenHash
        });

        if (!session) {
            throw new ApiError(401, "Invalid refresh token.");
        }

        if (session.revokedAt) {
            if (session.replacedBy && Date.now() - session.revokedAt.getTime() < 5000) {
                throw new ApiError(409, "Session refresh already completed. Retry with the current cookie.");
            }
            await Session.updateMany(
                {
                    familyId: session.familyId,
                    revokedAt: null
                },
                {
                    revokedAt: new Date()
                }
            );

            throw new ApiError(
                401,
                "Refresh token reuse detected. Please log in again."
            );
        }

        if (session.expiresAt <= new Date()) {
            throw new ApiError(401, "Refresh token expired.");
        }

        const user = await User.findById(session.user);

        if (!user || user.status !== ACCOUNT_STATUS.ACTIVE) {
            throw new ApiError(401, "Invalid user session.");
        }

        const newRefreshToken = generateRefreshToken();
        const newTokenHash = hashRefreshToken(newRefreshToken);

        const newAccessToken = generateAccessToken(user._id, session.familyId);

        const newSessionId = new mongoose.Types.ObjectId();

        const newExpiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        );

        const dbSession = await mongoose.startSession();

        try {
            await dbSession.withTransaction(async () => {
                const result = await Session.updateOne(
                    {
                        _id: session._id,
                        revokedAt: null,
                        expiresAt: { $gt: new Date() }
                    },
                    {
                        $set: {
                            revokedAt: new Date(),
                            replacedBy: newSessionId
                        }
                    },
                    { session: dbSession }
                );

                if (result.modifiedCount !== 1) {
                    throw new ApiError(
                        409,
                        "Session refresh already completed. Retry with the current cookie."
                    );
                }

                await Session.create(
                    [{
                        _id: newSessionId,
                        user: user._id,
                        tokenHash: newTokenHash,
                        familyId: session.familyId,
                        expiresAt: newExpiresAt
                    }],
                    { session: dbSession }
                );
            });
        } finally {
            await dbSession.endSession();
        }

        return {
            accessToken: newAccessToken,
            refreshToken: newRefreshToken
        };
    }

    async logout(refreshToken) {
        if (!refreshToken) {
            return;
        }

        const tokenHash = hashRefreshToken(refreshToken);

        await mongoose.connection.transaction(async (dbSession) => {
            const session = await Session.findOne({ tokenHash }).session(dbSession);
            if (session) {
                await Session.updateMany(
                    { user: session.user, familyId: session.familyId, revokedAt: null },
                    { $set: { revokedAt: new Date() } },
                    { session: dbSession }
                );
            }
        });
    }

    async logoutAll(userId) {
        await mongoose.connection.transaction((dbSession) =>
            Session.updateMany(
                { user: userId, revokedAt: null },
                { $set: { revokedAt: new Date() } },
                { session: dbSession }
            )
        );
    }

    async getGoogleAuthUrl(state) {
        return googleOAuthClient.generateAuthUrl({
            access_type: "online",
            scope: [
                "openid",
                "email",
                "profile"
            ],
            state
        });
    }

    async verifyGoogleCode(code) {
        const { tokens } = await googleOAuthClient.getToken(code);

        if (!tokens.id_token) {
            throw new ApiError(401, "Google ID token missing.");
        }

        const ticket = await googleOAuthClient.verifyIdToken({
            idToken: tokens.id_token,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();

        if (
            !payload ||
            !payload.name ||
            !payload.sub ||
            !payload.email ||
            payload.email_verified !== true
        ) {
            throw new ApiError(401, "Google account verification failed.");
        }

        return {
            googleId: payload.sub,
            email: payload.email.toLowerCase(),
            name: payload.name,
            avatar: payload.picture
        };
    }

    async findOrCreateGoogleUser(googleProfile) {
        let user = await User.findOne({
            googleId: googleProfile.googleId
        });

        if (user) {
            if (user.status !== ACCOUNT_STATUS.ACTIVE) {
                throw new ApiError(403, "Your account is inactive.");
            }

            return user;
        }

        const existingUser = await User.findOne({
            email: googleProfile.email
        });

        if (existingUser) {
            throw new ApiError(
                409,
                "An account with this email already exists. Please log in using your existing authentication method."
            );
        }

        user = await User.create({
            name: googleProfile.name,
            email: googleProfile.email,
            googleId: googleProfile.googleId,
            avatar: googleProfile.avatar || null,
            isVerified: true
        });

        return user;
    }

    async loginWithGoogle(code) {
        const googleProfile = await this.verifyGoogleCode(code);

        const user = await this.findOrCreateGoogleUser(googleProfile);

        const { accessToken, refreshToken } =
            await this.createSession(user._id);

        const userObject = user.toObject();

        return {
            user: serializeUser(user),
            accessToken,
            refreshToken
        };
    }

    async verifyEmail(rawToken) {

        const tokenHash = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        const user = await User.findOne({
            verificationTokenHash: tokenHash
        });

        if (!user) {
            throw new ApiError(
                400,
                "Invalid verification token."
            );
        }

        if (
            !user.verificationTokenExpiry ||
            user.verificationTokenExpiry < new Date()
        ) {
            throw new ApiError(
                400,
                "Verification token has expired."
            );
        }

        user.isVerified = true;

        user.verificationTokenHash = null;
        user.verificationTokenExpiry = null;

        await user.save();

        return {
            message: "Email verified successfully."
        };
    }

    async updateProfile(userId, name) {

        const user = await User.findById(userId);

        if (!user) {
            throw new ApiError(
                404,
                "User not found."
            );
        }

        user.name = name;

        await user.save();

        return serializeUser(user);
    }
}

const authService = new AuthService();

export default authService;