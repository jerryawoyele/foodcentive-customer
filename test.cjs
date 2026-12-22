delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VERCEL;
process.env.DB_PATH = "memory://";
const { server, db } = require("./server.cjs");
const assert = require("node:assert/strict");
server.listen(0, "127.0.0.1", async () => {
  try {
    const url = "http://127.0.0.1:" + server.address().port + "/";
    let cookie = "";
    const call = async (route, data = {}, key = "", status = 200) => {
      const res = await fetch(url + "api/" + route, {
        method: "POST",
        body: JSON.stringify(data),
        headers: {
          "Content-Type": "application/json",
          Authorization: key,
          Cookie: cookie,
        },
      });
      if (res.headers.has("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      const result = await res.json();
      assert.equal(res.status, status, route + ": " + result.error);
      return result;
    };

    process.env.FOODCENTIVE_ADMIN_EMAIL = "admin@gmail.com";
    const google = async (email, expected = 200) => {
      const { nonce, clientId } = await call("google-config");
      require("google-auth-library").OAuth2Client.prototype.verifyIdToken =
        async (options) => {
          assert.equal(options.audience, clientId);
          return {
            getPayload: () => ({
              nonce: options.idToken,
              sub: email,
              email,
              name: "Guest",
              email_verified: true,
            }),
          };
        };
      await call("google", { credential: "wrong-nonce" }, "", 400);
      await call("google", { credential: nonce }, "", expected);
    };
    await call("admin", {}, "", 401);
    await call("google", { credential: "invalid" }, "", 400);
    const data = {
      restaurant: "Kitchen",
      contact: "Sam",
      area: "Epe",
      phone: "0801 234 5678",
      email: "sam@example.com",
    };
    for (const field in data)
      await call("restaurants", { ...data, [field]: "" }, "", 400);
    const { reference, key } = await call("restaurants", data);
    await call("restaurants", { ...data, phone: "+2348012345678" }, "", 400);
    const other = await call("restaurants", { ...data, area: "Ojo" });
    const start = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
    const campaign = { title: "Rice", terms: "Free drink", start, end: start };
    await call("create", campaign, key, 400);
    await google("admin@gmail.com");
    const adminCookie = cookie;
    const decide = (category, target, decision, previous, status = 200) =>
      call("admin", { category, target, decision, previous }, "", status);
    assert.equal((await call("admin")).restaurants.length, 2);
    await decide("restaurants", reference, "reject", 0);
    await call("create", campaign, key, 400);
    await decide("restaurants", reference, "approve", -1);
    await decide("restaurants", reference, "reject", 0, 400);
    await decide("restaurants", other.reference, "approve", 0);
    const { id } = await call("create", campaign, key);
    assert.equal((await call("discover")).campaigns.length, 1);
    await decide("campaigns", id, "pause", false);
    assert.equal((await call("discover")).campaigns.length, 0);
    await call("issue", { id, receipt: "xx" }, key, 400);
    await decide("campaigns", id, "resume", true);
    cookie = "";
    const receipt = { id, receipt: "ABC" };
    await call("issue", receipt, other.key, 400);
    const { code } = await call("issue", receipt, key);
    await call("issue", receipt, key, 400);
    await call("verify", { code }, "", 401);
    await call("submit", { code }, "", 401);
    const like = { story: "sample-0", liked: true };
    await call("like", like, "", 401);
    assert.equal((await call("browse")).restaurants.length, 2);
    const diner = "diner@example.com";
    await google(diner);
    await call("admin", {}, "", 403);
    const customerId = (await call("profile")).user.id;
    await call("like", like);
    await call("logout");
    assert.equal((await call("profile")).user, null);
    await google(diner);
    assert.deepEqual((await call("profile")).user.likes, ["sample-0"]);
    await call("verify", { code: "bad" }, "", 400);
    assert.equal((await call("verify", { code })).campaign.ref, reference);
    const entry = {
      code,
      url: "https://www.instagram.com/reel/test/",
      email: data.email,
      published: start,
    };
    await call("submit", { ...entry, published: "2020-01-01" }, "", 400);
    await call("submit", { ...entry, url: "https://example.com" }, "", 400);
    await call("submit", entry);
    await call("submit", entry, "", 400);
    const second = await call("issue", { id, receipt: "xyz" }, key);
    await call(
      "submit",
      { ...entry, ...second, url: entry.url + "?share=2" },
      "",
      400,
    );
    const review = {
      id: (await call("dashboard", {}, key)).entries[0].id,
      status: "Approved",
    };
    await call("review", review, other.key, 400);
    await call("review", review, key);
    assert.equal((await call("status", { code })).status, "Approved");
    assert.equal((await call("browse")).stories.length, 1);
    assert.equal((await call("profile")).user.entries[0].status, "Approved");
    await call("logout");
    cookie = adminCookie;
    const snapshot = await call("admin");
    assert.equal(snapshot.videos.length, 1);
    assert.equal(snapshot.campaigns[0].submissions, 1);
    await decide("videos", review.id, "reject", "Approved");
    assert.equal((await call("browse")).stories.length, 0);
    await decide("videos", review.id, "approve", "Rejected");
    await decide("customers", customerId, "suspend", false);
    await google(diner, 400);
    cookie = adminCookie;
    await decide("customers", customerId, "restore", true);
    await decide("customers", snapshot.actor, "suspend", false, 400);
    assert.equal((await call("admin")).events.length, 9);
    await google("second@example.com");
    await call("status", { code }, "", 400);
    assert.equal((await call("profile")).user.entries.length, 0);
    await db.exec("UPDATE campaigns SET \"end\"='2020-01-01'");
    await call("verify", second, "", 400);
    assert.equal((await call("discover")).campaigns.length, 0);
    for (const file of ["restaurants.sqlite", "server.cjs"])
      assert.equal((await fetch(url + file)).status, 404);
    for (const file of [
      "",
      "explore.html",
      "trending",
      "discover",
      "profile",
      "restaurant",
      "campaigns",
      "admin",
      "dashboard",
      "manifest.webmanifest",
    ])
      assert.equal((await fetch(url + file)).status, 200);
    const clip = require("node:fs")
      .readdirSync("dist/assets")
      .find((name) => name.endsWith(".mp4"));
    const part = await fetch(url + "assets/" + clip, {
      headers: { Range: "bytes=0-15" },
    });
    assert.equal(part.status, 206);
    assert.equal((await part.arrayBuffer()).byteLength, 16);
    const page = await fetch(url);
    assert.equal(page.headers.get("cache-control"), "no-cache");
    const assets = [...(await page.text()).matchAll(/"(\/assets\/[^"]+)"/g)];
    assert.ok(assets.length >= 2);
    for (const [, asset] of assets) {
      const response = await fetch(url + asset.slice(1));
      assert.equal(response.status, 200);
      assert.match(response.headers.get("cache-control"), /immutable/);
    }
    assert.equal(
      (await fetch(url + "api/discover")).headers.get("cache-control"),
      "no-store",
    );
    console.log("FoodCentive integration tests passed");
  } finally {
    server.close();
    await db.close();
  }
});
