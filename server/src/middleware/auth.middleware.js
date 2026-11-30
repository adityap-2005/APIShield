import jwt from "jsonwebtoken";
import Session from "../models/session.model.js";
import User from "../models/user.model.js";
import { ACCOUNT_STATUS } from "../constants/accountStatus.js";

const protect = async (req, res, next) => {
    try {

        const authHeader = req.headers.authorization;

        if (
            !authHeader ||
            !authHeader.startsWith("Bearer ")
        ) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User not found"
            });
        }

        if (user.status !== ACCOUNT_STATUS.ACTIVE) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive."
            });
        }

        const activeSession = typeof decoded.familyId === "string" && await Session.exists({
            user: user._id,
            familyId: decoded.familyId,
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        });
        if (!activeSession) {
            return res.status(401).json({ success: false, message: "Session is no longer active." });
        }

        req.user = user;

        next();

    } catch (error) {

        if (!(error instanceof jwt.JsonWebTokenError)) return next(error);
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });

    }
};

export default protect;