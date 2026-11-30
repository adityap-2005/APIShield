
import jwt from "jsonwebtoken";
import crypto from "crypto";

export const generateAccessToken = (userId, familyId) => {
    return jwt.sign(
        { userId, familyId },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m"
        }
    );
};

export const generateRefreshToken = () => {
    return crypto.randomBytes(64).toString("hex");
};

export const hashRefreshToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};
