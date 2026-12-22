// The SQLite service runs on a persistent host. Never write accounts to a function's temporary filesystem.
const actions = new Set([
  "browse",
  "profile",
  "discover",
  "restaurants",
  "signup",
  "login",
  "logout",
  "like",
  "verify",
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
  if (req.method !== "POST") return send(405, { error: "POST required." });
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return send(415, { error: "JSON required." });
  const origin = process.env.FOODCENTIVE_API_ORIGIN;
  if (!origin) {
    // Only public, bundled stories are available until a durable API is connected.
    if (action === "browse")
      return send(200, { restaurants: [], stories: [], offline: true });
    if (action === "profile") return send(200, { user: null, offline: true });
    if (action === "discover")
      return send(200, { campaigns: [], offline: true });
    return send(503, {
      error:
        "Accounts and campaign actions are unavailable until the FoodCentive service is connected.",
    });
  }
  try {
    const target = new URL(origin);
    if (
      target.protocol !== "https:" ||
      target.host === req.headers.host ||
      target.username ||
      target.password ||
      target.pathname !== "/" ||
      target.search ||
      target.hash
    )
      return send(503, { error: "Invalid FoodCentive service configuration." });
    const body = JSON.stringify(req.body);
    if (!body || typeof req.body !== "object" || !req.body)
      return send(400, { error: "Invalid submission." });
    if (Buffer.byteLength(body) > 4096)
      return send(413, { error: "Submission too large." });
    const headers = { "Content-Type": "application/json" };
    const session = req.headers.cookie?.match(
      /(?:^|;\s*)(fc_session=[\w-]+)/,
    )?.[1];
    if (session) headers.Cookie = session;
    if (req.headers.authorization)
      headers.Authorization = req.headers.authorization;
    const response = await fetch(new URL("/api/" + action, target), {
      method: "POST",
      headers,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw Error();
    const payload = await response.json();
    const cookie = response.headers.get("set-cookie");
    if (cookie?.startsWith("fc_session="))
      res.setHeader(
        "Set-Cookie",
        /;\s*Secure\b/i.test(cookie) ? cookie : cookie + "; Secure",
      );
    return send(response.status, payload);
  } catch {
    return send(502, {
      error: "Unable to contact the FoodCentive service. Please retry.",
    });
  }
};
