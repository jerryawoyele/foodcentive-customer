const assert = require("node:assert/strict");
const handler = require("./api/[action].js");
async function call(route, body = {}, headers = {}, method = "POST") {
  const response = {
    headers: {},
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(n) {
      this.statusCode = n;
      this.code = n;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
  return handler(
    {
      url: "/api/" + route,
      method,
      socket: { encrypted: true },
      headers: {
        host: "foodcentive.vercel.app",
        "content-type": "application/json",
        ...headers,
      },
      body,
    },
    response,
  );
}
async function test() {
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.VERCEL;
  delete process.env.DB_PATH;
  assert.equal((await call("browse")).data.offline, true);
  assert.equal((await call("restaurants")).code, 503);
  process.env.DB_PATH = "memory://";
  const { db, ready } = require("./server.cjs");
  await ready;
  try {
    assert.equal((await call("restaurants", {})).code, 400);
    await db.exec(
      "INSERT INTO customers(email,name,google_sub,account_type) VALUES ('owner@example.com','Test','test','restaurant'); INSERT INTO sessions(digest,customer,expires) VALUES ('" +
        require("node:crypto")
          .createHash("sha256")
          .update("tester")
          .digest("hex") +
        "',1,9999999999999)",
    );
    const auth = { cookie: "fc_session=tester" };
    const store = await call(
      "restaurants",
      {
        restaurant: "Test Kitchen",
        area: "Lekki",
        contact: "Test",
        phone: "08012345678",
        email: "owner@example.com",
      },
      auth,
    );
    assert.equal(store.code, 200);
    await db.exec("UPDATE owners SET approved=1");
    const browse = await call("browse");
    assert.equal(browse.code, 200);
    assert.equal(browse.data.restaurants[0].restaurant, "Test Kitchen");
    assert.equal(browse.headers["cache-control"], "private, no-store");
    for (const route of ["browse", "discover"]) {
      const response = await call(route, {}, {}, "GET");
      assert.match(response.headers["vercel-cdn-cache-control"], /s-maxage=30/);
    }
    assert.equal(
      (await call("dashboard", { ref: store.data.reference }, auth)).code,
      200,
    );
    const config = await call("google-config");
    assert.match(config.headers["set-cookie"], /Secure/);
    const cookie = config.headers["set-cookie"].split(";")[0];
    assert.equal(
      (await call("google", { credential: "invalid" }, { cookie })).code,
      400,
    );
    assert.equal((await call("admin")).code, 401);
    const profile = await call("profile", {}, { cookie });
    assert.equal(profile.code, 200);
    assert.equal(profile.headers["cache-control"], "private, no-store");
    assert.equal(profile.data.user, null);
    assert.equal((await call("profile")).data.user, null);
    assert.equal((await call("like")).code, 401);
    console.log("Vercel PostgreSQL handler and cache tests passed");
  } finally {
    await db.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
