import ApiError from "../utils/ApiError.js";
import trustedOrigins from "../config/origins.js";

const validateOrigin = (req, res, next) => {
    const origin = req.get("Origin");

    if (!origin || !trustedOrigins.has(origin)) {
        return next(
            new ApiError(403, "Untrusted request origin.")
        );
    }

    next();
};

export default validateOrigin;