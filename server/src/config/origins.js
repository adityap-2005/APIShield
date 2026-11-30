import "dotenv/config";

const trustedOrigins = new Set();
if (process.env.FRONTEND_URL) {
    trustedOrigins.add(new URL(process.env.FRONTEND_URL).origin);
}

if (process.env.NODE_ENV !== "production") {
    trustedOrigins.add("http://localhost:5173");
}

export default trustedOrigins;