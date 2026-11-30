import ApiError from "../utils/ApiError.js";

export default function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);

    let status = error instanceof ApiError ? error.statusCode : 500;
    let message = error instanceof ApiError ? error.message : "Internal server error.";
    if (error.name === "CastError" || error.name === "ValidationError" || error.type === "entity.parse.failed") {
        status = 400;
        message = "Invalid request data.";
    } else if (error.type === "entity.too.large") {
        status = 413;
        message = "Request body is too large.";
    } else if (error.code === 11000 || error.name === "VersionError" || error.code === 112) {
        status = 409;
        message = "The request conflicts with existing data. Refresh and retry.";
    }
    if (status >= 500) {
        console.error("Request failed", { method: req.method, route: req.route?.path, status, type: error.name });
    }
    return res.status(status).json({
        success: false,
        message,
        errors: error instanceof ApiError && status < 500 ? error.errors : []
    });
}
