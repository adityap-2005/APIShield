import mongoose from "mongoose";

const schema = new mongoose.Schema({
    _id: { type: String, required: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true }
}, { versionKey: false });

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitBucket = mongoose.model("RateLimitBucket", schema);

export async function incrementRateLimit(id, expiresAt) {
    const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt } };
    try {
        const bucket = await RateLimitBucket.findOneAndUpdate({ _id: id }, update, {
            upsert: true,
            returnDocument: "after"
        }).lean();
        return bucket.count;
    } catch (error) {
        if (error.code !== 11000) throw error;
        const bucket = await RateLimitBucket.findOneAndUpdate({ _id: id }, { $inc: { count: 1 } }, {
            returnDocument: "after"
        }).lean();
        return bucket.count;
    }
}
