const assert = require("node:assert/strict");
const handler = require("./api/[action].js");
const { Readable } = require("node:stream");
process.env.DB_PATH = ":memory:";
const { server, db } = require("./server.cjs");
async function call(route, body = {}, headers = {}) {
  const response = {
    headers: {},
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(n) {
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
      method: "POST",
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
  delete process.env.FOODCENTIVE_API_ORIGIN;
  assert.equal((await call("browse")).data.offline, true);
  assert.equal((await call("profile")).data.user, null);
  assert.equal((await call("restaurants")).code, 503);
  assert.equal((await call("unknown")).code, 404);
  process.env.FOODCENTIVE_API_ORIGIN = "https://foodcentive.vercel.app";
  assert.equal((await call("profile")).code, 503);
  process.env.FOODCENTIVE_API_ORIGIN = "https://origin.example.com";
  // Drive the actual server request handler in memory without any network access.
  global.fetch = async (url, options) => {
    assert.equal(url.host, "origin.example.com");
    assert.equal(options.redirect, "error");
    assert.ok(!options.headers.Cookie?.includes("unrelated"));
    const req = Readable.from([options.body]);
    Object.assign(req, {
      method: "POST",
      url: url.pathname,
      socket: { remoteAddress: "127.0.0.1", encrypted: true },
      headers: Object.fromEntries(new Headers(options.headers)),
    });
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      writeHead(n, h) {
        this.status = n;
        Object.assign(this.headers, h);
      },
      end(value) {
        this.body = value;
      },
    };
    await server.listeners("request")[0](req, res);
    return new Response(res.body, { status: res.status, headers: res.headers });
  };
  const store = await call("restaurants", {
    restaurant: "Test Kitchen",
    area: "Lekki",
    contact: "Test",
    phone: "08012345678",
    email: "owner@example.com",
  });
  assert.equal(store.code, 200);
  db.exec("UPDATE owners SET approved=1");
  const browse = await call("browse");
  assert.equal(browse.code, 200);
  assert.equal(browse.data.restaurants[0].restaurant, "Test Kitchen");
  assert.equal(browse.headers["cache-control"], "private, no-store");
  assert.equal(
    (await call("dashboard", {}, { authorization: store.data.key })).code,
    200,
  );
  const auth = await call("signup", {
    name: "Guest",
    email: "guest@example.com",
    password: "test-credentials",
  });
  assert.match(auth.headers["set-cookie"], /Secure/);
  const cookie =
    "unrelated=private; " + auth.headers["set-cookie"].split(";")[0];
  const profile = await call("profile", {}, { cookie });
  assert.equal(profile.code, 200);
  assert.equal(profile.data.user.name, "Guest");
  assert.equal((await call("profile")).data.user, null);
  assert.equal((await call("like")).code, 401);
  global.fetch = async () => {
    throw new Error("offline");
  };
  assert.equal((await call("profile")).code, 502);
  console.log("Vercel adapter and in-memory backend tests passed");
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
