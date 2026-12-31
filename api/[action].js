const actions = new Set([
  "artwork",
  "meal-photo",
  "browse",
  "shop",
  "wallet",
  "growth",
  "notifications",
  "contact",
  "profile",
  "area",
  "save-profile",
  "preferences",
  "logout-all",
  "spending",
  "discover",
  "restaurants",
  "email-start",
  "email-confirm",
  "google-config",
  "google",
  "admin",
  "logout",
  "like",
  "join",
  "proof",
  "proof-review",
  "stores",
  "claim",
  "social",
  "submit",
  "status",
  "dashboard",
  "create",
  "issue",
  "review",
]);
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const send = (status, body) => res.status(status).json(body);
  const action = new URL(req.url, "https://localhost").pathname
    .split("/")
    .pop();
  if (!actions.has(action)) return send(404, { error: "Unknown action." });
  const publicRead =
    req.method === "GET" &&
    ["browse", "discover", "artwork", "meal-photo"].includes(action);
  if (!publicRead && req.method !== "POST")
    return send(405, { error: "POST required." });
  if (
    !publicRead &&
    req.headers["content-type"]?.split(";")[0] !== "application/json"
  )
    return send(415, { error: "JSON required." });
  if (
    !process.env.DATABASE_URL &&
    !process.env.POSTGRES_URL &&
    process.env.DB_PATH !== "memory://"
  ) {
    if (action === "browse")
      return send(200, { restaurants: [], stories: [], offline: true });
    if (action === "profile") return send(200, { user: null, offline: true });
    if (action === "discover")
      return send(200, { campaigns: [], offline: true });
    return send(503, { error: "The database is not connected yet." });
  }
  try {
    if (action === "meal-photo")
      return await require("../merchant.cjs").servePhoto(req, res);
    if (action === "artwork")
      return await require("../server.cjs").serveArtwork(req, res);
    const data = publicRead ? {} : req.body;
    if (!data || typeof data !== "object" || Array.isArray(data))
      return send(400, { error: "Invalid submission." });
    if (
      Buffer.byteLength(JSON.stringify(data)) >
      (["join", "social", "shop"].includes(action) ? 3000000 : 4096)
    )
      return send(413, { error: "Submission too large." });
    const result = await require("../server.cjs").customerApi(
      action,
      data,
      req,
      res,
    );
    if (result.error)
      return send(
        [401, 403].includes(res.statusCode) ? res.statusCode : 400,
        result,
      );
    if (publicRead) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader(
        "Vercel-CDN-Cache-Control",
        "public, s-maxage=30, stale-while-revalidate=60",
      );
    }
    return send(200, result);
  } catch (error) {
    console.error("FoodCentive API error", action, error.code);
    return send(500, { error: "Service unavailable. Please retry." });
  }
};
