import areas from "../../src/areas.json";
// Keep API requests same-origin for Pages sessions, with a single PostgreSQL backend.
export async function onRequest({ request }) {
  const url = new URL(request.url);
  const headers = new Headers();
  for (const name of [
    "accept",
    "content-type",
    "cookie",
    "authorization",
    "origin",
  ]) {
    const value = request.headers.get(name);
    if (value)
      headers.set(
        name,
        name === "cookie"
          ? value
              .split(/;\s*/)
              .filter((c) => /^fc_(session|nonce|email)=/.test(c))
              .join("; ")
          : value,
      );
  }
  const response = await fetch(
    "https://foodcentive.vercel.app" + url.pathname + url.search,
    {
      method: request.method,
      headers,
      body: ["HEAD", "GET"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    },
  );
  if (url.pathname === "/api/area" && response.ok) {
    const value = await response.clone().json();
    if ("suggestion" in value) {
      const city =
        request.cf?.country === "NG" && request.cf?.regionCode === "LA"
          ? request.cf.city?.toLowerCase()
          : "";

      return Response.json(
        { suggestion: areas.find((a) => a.toLowerCase() === city) || "" },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  return response;
}
