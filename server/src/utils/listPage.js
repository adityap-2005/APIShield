import ApiError from "./ApiError.js";

export function listPage(req, res) {
    function positiveInteger(value, fallback, max) {
        if (value === undefined) return fallback;
        if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) throw new ApiError(400, "Invalid pagination parameters.");
        const number = Number(value);
        if (!Number.isSafeInteger(number) || number > max) throw new ApiError(400, "Invalid pagination parameters.");
        return number;
    }
    const page = positiveInteger(req.query.page, 1, 10000);
    const limit = positiveInteger(req.query.limit, 200, 200);
    res.set("X-Page", String(page)).set("X-Page-Limit", String(limit));
    return { skip: (page - 1) * limit, limit };
}
