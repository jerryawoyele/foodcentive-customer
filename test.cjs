delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VERCEL;
process.env.DB_PATH = "memory://";
const { server, db } = require("./server.cjs");
const assert = require("node:assert/strict");
server.keepAliveTimeout = 60000;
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

    // A Pages rewrite to /index.html triggers a permanent redirect to /.
    const rewrites = require("node:fs")
      .readFileSync(
        require("node:path").join(__dirname, "public", "_redirects"),
        "utf8",
      )
      .trim()
      .split(/\r?\n/);
    for (const path of [
      "/admin",
      "/profile",
      "/settings",
      "/campaigns",
      "/campaigns/:id",
    ]) {
      assert.ok(rewrites.includes(path + " / 200"), path);
    }
    process.env.FOODCENTIVE_ADMIN_EMAIL = "admin@gmail.com";
    const google = async (
      email,
      expected = 200,
      accountType = "customer",
      invite,
    ) => {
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
      await call(
        "google",
        { credential: nonce, accountType, invite },
        "",
        expected,
      );
    };
    await call("contact", { inbox: true }, "", 403);
    const ticket = await call("contact", {
      email: "guest@example.org",
      message: "Help with my order",
    });
    assert.ok(ticket.id);
    for (const page of [
      "sign-in",
      "bag",
      "terms",
      "contact",
      "privacy",
      "about",
      "payments",
    ])
      assert.equal((await fetch(url + page)).status, 200);
    assert.equal((await fetch(url + "not-a-page")).status, 404);
    await call("admin", {}, "", 401);
    await call("google", { credential: "invalid" }, "", 400);
    const data = {
      restaurant: "Kitchen",
      contact: "Sam",
      area: "Epe",
      phone: "0801 234 5678",
      email: "sam@example.com",
    };
    await call("restaurants", data, "", 400);
    await google("someone@outlook.com");
    assert.equal((await call("profile")).user.promptArea, true);
    await call("area", { promptShown: true });
    await google("someone@outlook.com");
    const returning = (await call("profile")).user;
    assert.equal(returning.promptArea, false);
    assert.equal(returning.area, "");
    assert.equal((await call("profile")).user.business, false);
    await call(
      "restaurants",
      { ...data, email: "someone@outlook.com" },
      "",
      400,
    );
    await google(data.email, 200, "restaurant");
    const manager = cookie;
    assert.equal((await call("profile")).user.business, true);
    for (const field in data)
      await call("restaurants", { ...data, [field]: "" }, "", 400);
    const { reference } = await call("restaurants", data);
    await call("restaurants", { ...data, phone: "+2348012345678" }, "", 400);
    const other = await call("restaurants", { ...data, area: "Ojo" });
    const start = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
    const campaign = {
      title: "Rice",
      budget: 100000,
      terms: "Free drink",
      start,
      end: start,
    };
    await call("create", { ...campaign, ref: reference }, "", 400);
    await google("admin@gmail.com");
    assert.equal(
      (await call("contact", { inbox: true })).messages[0].id,
      ticket.id,
    );
    const adminCookie = cookie;
    const decide = (category, target, decision, previous, status = 200) =>
      call("admin", { category, target, decision, previous }, "", status);
    assert.equal((await call("admin")).restaurants.length, 2);
    await decide("restaurants", reference, "reject", 0);
    await call("create", { ...campaign, ref: reference }, "", 400);
    await decide("restaurants", reference, "approve", -1);
    await decide("restaurants", reference, "reject", 0, 400);
    await decide("restaurants", other.reference, "approve", 0);
    cookie = manager;
    for (const budget of [0, -1, 0.5, 1000000000, undefined])
      await call("create", { ...campaign, ref: reference, budget }, "", 400);
    const { id } = await call("create", { ...campaign, ref: reference });
    assert.equal((await call("discover")).campaigns.length, 1);
    assert.equal((await call("discover")).campaigns[0].budget, 100000);
    cookie = adminCookie;
    await decide("campaigns", id, "pause", false);
    assert.equal((await call("discover")).campaigns.length, 0);
    await call("issue", { id, receipt: "xx" }, "", 400);
    await decide("campaigns", id, "resume", true);
    cookie = "";
    await call("join", { id }, "", 401);
    await call("submit", { id }, "", 401);
    const like = { story: "sample-0", liked: true };
    await call("like", like, "", 401);
    assert.equal((await call("browse")).restaurants.length, 2);
    const diner = "diner@example.com";
    await google(diner);
    await call("admin", {}, "", 403);

    await call("save-profile", {
      name: "Creator",
      handle: "creator_24",
      bio: "Local food",
      color: 1,
    });
    await call("area", { area: "Ikeja" });
    await call("area", { area: "1 Road" }, "", 400);
    const updated = (await call("profile")).user;
    assert.equal(updated.handle, "creator_24");
    assert.equal(updated.area, "Ikeja");
    assert.equal(updated.promptArea, false);
    const { suggest } = require("./geo.cjs");
    assert.equal(suggest("Lagos", "LA", "NG"), "Lagos");
    assert.equal(
      suggest("Victoria%20Island", "Lagos", "NG"),
      "Victoria Island",
    );
    assert.equal(suggest("Ikeja", "NG-LA", "NG"), "Ikeja");
    assert.equal(suggest("", "LA", "NG"), "");
    assert.equal(suggest("London", "ENG", "GB"), "");
    await call("preferences", { area: "Lekki", motion: true, autoplay: false });
    const prefs = (await call("profile")).user;
    assert.equal(prefs.area, "Lekki");
    assert.equal(prefs.motion, true);
    assert.equal(prefs.autoplay, false);
    await call(
      "preferences",
      { area: "123 Street", motion: false, autoplay: true },
      "",
      400,
    );

    await call("spending", { id, spent: 100, previous: 0 }, "", 400);
    const customerId = (await call("profile")).user.id;
    await call("like", like);
    await call("logout");
    assert.equal((await call("profile")).user, null);
    await google(diner);
    assert.deepEqual((await call("profile")).user.likes, ["sample-0"]);
    await call("like", { ...like, liked: false });
    assert.deepEqual((await call("profile")).user.likes, []);
    await call("like", like);
    const share = await fetch(url + "foodcentive-share.jpg");
    assert.equal(share.status, 200);
    assert.match(share.headers.get("content-type"), /image\/jpeg/);
    assert.match(
      await (await fetch(url)).text(),
      /og:image" content="https:\/\/foodcentive.pages.dev\/foodcentive-share.jpg/,
    );

    const photo = "data:image/jpeg;base64,/9j/" + "A".repeat(140);
    await call("join", { id, purchased: start }, "", 400);
    await call("join", { id, purchased: "2020-01-01", photo }, "", 400);
    await call("join", { id, purchased: start, photo });
    await call("join", { id, purchased: start, photo }, "", 400);
    const dinerCookie = cookie;
    await call("dashboard", { ref: reference }, "", 400);
    await call(
      "submit",
      { id, published: start, url: "https://www.instagram.com/reel/test/" },
      "",
      400,
    );
    cookie = manager;
    const { code } = (await call("dashboard", { ref: reference })).proofs[0];
    assert.equal((await call("proof", { ref: reference, code })).photo, photo);
    await call(
      "proof-review",
      { ref: other.reference, code, status: "Approved" },
      "",
      400,
    );
    await call("proof-review", { ref: reference, code, status: "Approved" });
    cookie = dinerCookie;
    await call("proof", { ref: reference, code }, "", 400);
    const entry = {
      id,
      url: "https://www.instagram.com/reel/test/",
      email: data.email,
      published: start,
    };
    await call("submit", { ...entry, published: "2020-01-01" }, "", 400);
    await call("submit", { ...entry, url: "https://example.com" }, "", 400);
    await call("submit", entry);
    await call("submit", entry, "", 400);

    cookie = manager;
    const review = {
      id: (await call("dashboard", { ref: reference })).entries[0].id,
      status: "Approved",
    };
    await call("review", { ...review, ref: other.reference }, "", 400);
    await call("review", { ...review, ref: reference });
    cookie = dinerCookie;
    assert.equal((await call("browse")).stories.length, 1);
    const shopping = (op, data = {}, code = 200) =>
      call("shop", { op, ...data }, "", code);
    await shopping("rate", { ref: other.reference, stars: 5 }, 400);
    await shopping("rate", { ref: reference, stars: 6 }, 400);
    await shopping("rate", { ref: reference, stars: 3 });
    await shopping("rate", { ref: reference, stars: 4 });
    const dish = {
      ref: reference,
      name: "Jollof",
      category: "Rice",
      price: 3000,
      extras: [{ name: "Egg", price: 500 }],
      available: true,
    };
    await shopping("save", dish, 400);
    cookie = manager;
    const meal = (await shopping("save", dish)).id;
    const rated = (await shopping("menu")).meals.find((m) => m.id === meal);
    assert.equal(rated.stars, 4);
    assert.equal(rated.votes, 1);
    await shopping("link", { ref: reference, id: review.id, meal });
    assert.equal((await call("browse")).stories[0].meal, meal);
    cookie = dinerCookie;
    await shopping("manage", { ref: reference }, 400);
    await shopping("add", { id: meal, revision: 1, qty: 2, extras: [2] }, 400);
    const bag = await shopping("add", {
      id: meal,
      revision: 1,
      qty: 2,
      extras: [0],
      price: 1,
    });
    assert.equal(bag.bag[0].unit, 3500);
    const delivery = {
      address: "12 Test Street, Ikeja, Lagos",
      phone: "+234 801 234 5678",
      deliveryFee: (await shopping("cart")).deliveryFee,
    };
    assert.equal(delivery.deliveryFee, 1500);
    for (const invalid of [
      { address: "" },
      { phone: "abc" },
      { deliveryFee: 1 },
    ])
      await shopping(
        "checkout",
        { ...delivery, ...invalid, version: bag.version },
        400,
      );
    const request = await shopping("checkout", {
      ...delivery,
      version: bag.version,
      total: 1,
    });
    await shopping("checkout", { ...delivery, version: bag.version }, 400);
    assert.equal(Number((await shopping("history")).orders[0].total), 8500);
    assert.equal(request.total, 8500);
    const inbox = async () => (await call("notifications")).items;
    const notice = (await inbox())[0];
    assert.equal(notice.destination, "/orders?order=" + request.id);
    assert.equal(notice.unread, true);
    const restaurantInbox = async () =>
      (await call("notifications", { restaurant: true })).items;
    await call("notifications", { restaurant: true }, "", 403);
    const buyerSession = cookie;
    cookie = manager;
    await call("notifications", { read: notice.id }, "", 400);
    const incoming = (await restaurantInbox())[0];
    assert.equal(
      incoming.destination,
      "/restaurant-orders?store=" + reference + "&order=" + request.id,
    );
    assert.equal(incoming.unread, true);
    assert.ok(
      (await shopping("manage", { ref: reference })).orders.some(
        (o) => o.id === request.id,
      ),
    );
    await call("notifications", { read: incoming.id }, "", 400);
    await call("notifications", { read: incoming.id, restaurant: true });
    assert.equal(
      (await restaurantInbox()).find((n) => n.id === incoming.id).unread,
      false,
    );
    cookie = buyerSession;
    assert.equal((await inbox()).find((n) => n.id === notice.id).unread, true);
    await call("notifications", { read: notice.id });
    assert.equal((await inbox()).find((n) => n.id === notice.id).unread, false);
    const saved = (
      await db.query(
        "SELECT delivery_address,delivery_phone FROM food_orders WHERE id=$1",
        [request.id],
      )
    ).rows[0];
    assert.equal(saved.delivery_address, delivery.address);
    assert.equal(saved.delivery_phone, "+2348012345678");
    assert.equal((await shopping("cart")).bag.length, 0);
    const again = await shopping("add", {
      id: meal,
      revision: 1,
      qty: 1,
      extras: [],
    });
    cookie = manager;
    await shopping("respond", {
      ref: reference,
      id: request.id,
      status: "Available",
    });
    await shopping("save", {
      ...dish,
      id: meal,
      revision: 1,
      available: false,
    });
    cookie = dinerCookie;
    await shopping("checkout", { ...delivery, version: again.version }, 400);
    await shopping("quantity", { index: 0, qty: 0, version: again.version });
    await shopping("cancel", { id: request.id });
    await require("./wallet-test.cjs")({ call, shopping, delivery, url });
    const sampleMeals = require("./sample-meals.json");
    const current = await shopping("cart");
    const guestLine = { id: -1, qty: 2, revision: 1, extras: [0], unit: 1 };
    await shopping(
      "import",
      {
        version: current.version,
        lines: [guestLine, { ...guestLine, id: -3 }],
      },
      400,
    );
    assert.equal((await shopping("cart")).bag.length, 0);
    const imported = await shopping("import", {
      version: current.version,
      lines: [guestLine],
    });
    assert.equal(imported.bag[0].unit, 6200);
    await shopping(
      "import",
      { version: imported.version, lines: [guestLine] },
      400,
    );
    await shopping(
      "import",
      { version: current.version, replace: true, lines: [guestLine] },
      400,
    );
    await shopping("quantity", { index: 0, qty: 0, version: imported.version });
    assert.equal(new Set(sampleMeals.map((m) => m.ref)).size, 6);
    for (const m of sampleMeals) {
      const line = { id: m.id, revision: 1, qty: 2, extras: [0] };
      const testBag = await shopping("add", line);
      await shopping(
        "add",
        { ...line, id: m.ref === "sample-0" ? -3 : -1 },
        400,
      );
      const testOrder = await shopping("checkout", {
        ...delivery,
        version: testBag.version,
      });
      assert.ok(testOrder.id < 0);
      const receipt = (await shopping("history")).orders.find(
        (o) => o.id === testOrder.id,
      );
      assert.equal(receipt.status, "Sample checkout");
      assert.equal(
        Number(receipt.total),
        delivery.deliveryFee + 2 * (m.price + m.extras[0].price),
      );
      assert.equal(receipt.items[0].name, m.name);
    }
    assert.equal(
      (await db.query("SELECT count(*)::int AS n FROM food_orders")).rows[0].n,
      1,
    );

    assert.equal((await call("profile")).user.entries[0].status, "Approved");
    await call("logout");
    cookie = adminCookie;
    const snapshot = await call("admin");
    assert.equal(snapshot.videos.length, 1);
    assert.equal(snapshot.campaigns[0].submissions, 1);
    assert.equal(snapshot.campaigns[0].budget, 100000);
    await decide("videos", review.id, "reject", "Approved");
    assert.equal((await call("browse")).stories.length, 0);
    await decide("videos", review.id, "approve", "Rejected");
    await decide("customers", customerId, "suspend", false);
    await google(diner, 400);
    cookie = adminCookie;
    await decide("customers", customerId, "restore", true);
    await decide("customers", snapshot.actor, "suspend", false, 400);
    assert.equal((await call("admin")).events.length, 9);

    await call(
      "social",
      { ...campaign, artwork: "data:image/jpeg;base64,AAAA" },
      "",
      400,
    );
    const artwork =
      "data:image/jpeg;base64," +
      require("node:fs").readFileSync("preview0.jpg", "base64");
    const picture = await call("social", { ...campaign, artwork });
    const image = await fetch(url + "api/artwork?id=" + picture.id);
    assert.equal(image.headers.get("content-type"), "image/jpeg");
    assert.ok((await image.arrayBuffer()).byteLength > 4096);

    await call("spending", { id, spent: 100001, previous: 0 }, "", 400);
    await call("spending", { id, spent: 30000, previous: 0 });
    await call("spending", { id, spent: 50000, previous: 0 }, "", 400);
    assert.equal(
      (await call("discover")).campaigns.find((c) => c.id === id).spent,
      30000,
    );
    const { id: social } = await call("social", campaign);

    assert.ok((await call("profile")).user.owned.includes(social));
    await call("social", {
      ...campaign,
      id: social,
      title: "New creator brief",
      budget: 200000,
    });
    await call("social", { ...campaign, id }, "", 400);
    assert.equal(
      (await call("discover")).campaigns.find((c) => c.id === social).title,
      "New creator brief",
    );
    const cards = (await call("discover")).campaigns;
    assert.equal(cards.find((c) => c.id === social).has_artwork, false);
    assert.equal(cards.find((c) => c.id === picture.id).has_artwork, true);
    assert.equal((await fetch(url + "api/artwork?id=" + social)).status, 404);
    await google("second@example.com");
    await call(
      "social",
      { ...campaign, asset: "https://example.com/kit" },
      "",
      400,
    );
    await call("social", { ...campaign, id: social }, "", 400);
    await call("join", { id: social });
    await call("submit", {
      ...entry,
      id: social,
      url: "https://www.instagram.com/reel/social/",
    });
    assert.equal(
      (await call("profile")).user.entries[0].restaurant,
      "FoodCentive",
    );
    cookie = adminCookie;
    assert.equal((await call("admin")).videos.length, 2);
    await google("third@example.com");
    await call("status", { code }, "", 400);
    assert.equal((await call("profile")).user.entries.length, 0);
    await db.exec("UPDATE campaigns SET \"end\"='2020-01-01'");
    await call("join", { id: social }, "", 400);
    assert.equal((await call("discover")).campaigns.length, 0);
    const nativeFetch = global.fetch;
    delete process.env.RESEND_API_KEY;
    const email = "new@student.emberkitchen.test";
    await call(
      "email-start",
      { restaurant: true, email: "someone@gmail.com" },
      "",
      400,
    );
    await call("email-start", { email }, "", 400);
    process.env.RESEND_API_KEY = "test";
    process.env.EMAIL_FROM = "test@example.com";
    let otp;
    global.fetch = async (address, opts) => {
      if (address !== "https://api.resend.com/emails")
        return nativeFetch(address, opts);
      const message = JSON.parse(opts.body);
      otp = message.text.match(/\d{6}/)[0];
      return { ok: true };
    };
    await call("email-start", { email });
    const challenge = cookie;
    await call("email-start", { email }, "", 400);
    await call(
      "email-confirm",
      { code: otp === "123456" ? "000000" : "123456" },
      "",
      400,
    );
    await call("email-confirm", { code: otp, accountType: "restaurant" });
    assert.equal((await call("profile")).user.promptArea, true);
    assert.equal((await call("profile")).user.email, email);
    assert.equal((await call("stores")).stores.length, 0);
    await call("restaurants", { ...data, email });
    assert.equal((await call("stores")).stores.length, 1);
    await call("dashboard", { ref: reference }, "", 400);
    cookie = challenge;
    await call("email-confirm", { code: otp }, "", 400);
    await call("email-start", { email: "admin@gmail.com" });
    await call("email-confirm", { code: otp });
    assert.equal((await call("profile")).user.admin, false);
    await call("admin", {}, "", 403);
    await call("logout-all");
    assert.equal((await call("profile")).user, null);
    await call("email-start", { email: "expired@example.com" });
    await db.exec("UPDATE email_codes SET expires=0");
    await call("email-confirm", { code: otp }, "", 400);
    await call("email-start", { email: "locked@example.com" });
    for (let i = 0; i < 5; i++)
      await call(
        "email-confirm",
        { code: otp === "000000" ? "111111" : "000000" },
        "",
        400,
      );
    await call("email-confirm", { code: otp }, "", 400);
    global.fetch = nativeFetch;
    cookie = adminCookie;
    await call("admin", {}, "", 401);
    await google("admin@gmail.com");
    const { revision } = await call("admin");
    assert.deepEqual(await call("admin", { revision }), { unchanged: true });
    await db.exec("UPDATE campaigns SET paused=true");
    assert.notEqual((await call("admin", { revision })).revision, revision);
    for (const file of ["restaurants.sqlite", "server.cjs"])
      assert.equal((await fetch(url + file)).status, 404);
    for (const file of [
      "",
      "explore.html",
      "trending",
      "discover",
      "profile",
      "settings",
      "restaurant",
      "campaigns",
      "admin",
      "dashboard",
      "restaurant-campaigns",
      "campaigns/1",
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
    for (const email of ["a@student.uni.edu.ng", "b@students.uni.edu.ng"]) {
      await google(email);
      assert.equal((await call("profile")).user.business, false);
      await call("stores", {}, "", 400);
    }
    await google("admin@gmail.com");
    assert.equal((await call("profile")).user.business, true);
    const complaint = await call("contact", {
      op: "complain",
      topic: "Order",
      message: "Missing item in my order",
    });
    assert.equal(
      (await call("contact", { op: "complaints" })).tickets[0].id,
      complaint.id,
    );
    assert.equal(
      (await call("contact", { inbox: true })).messages[0].id,
      complaint.id,
    );
    await call(
      "contact",
      { op: "complain", topic: "Wallet", message: "" },
      "",
      400,
    );
    const setup = {
      menuFile: "data:application/pdf;base64,JVBERi0xLjQK",
      restaurant: "Studio",
      area: "Ikeja",
      contact: "Owner",
      phone: "08011122233",
      address: "20 Test St",
      kind: "Café",
      hours: Array(7).fill("09:00-17:00"),
      cuisines: ["Rice"],
      prep: 20,
      instructions: "private",
      meals: [
        {
          ...dish,
          extras: [
            { size: true, name: "Large", price: 500 },
            { size: true, name: "XL", price: 1000 },
          ],
        },
      ],
    };
    await shopping("onboard", { ...setup, meals: [{}] }, 400);
    const ref = (await shopping("onboard", setup)).reference;
    assert.equal(
      (await shopping("sourceMenu", { ref })).menu_file,
      setup.menuFile,
    );
    const mine = await shopping("manage", { ref });
    assert.equal(mine.meals.length, 1);
    assert.equal((await shopping("overview", { ref })).available, 1);
    assert.equal((await shopping("storefront", { ref })).info, undefined);
    assert.equal(
      (await shopping("menu")).meals.some((m) => m.ref === ref),
      false,
    );
    await shopping("updateStore", {
      ...setup,
      ref,
      version: 1,
      about: "Fresh",
    });
    await shopping("updateStore", { ...setup, ref, version: 1 }, 400);
    assert.equal((await shopping("settings", { ref })).info.about, "Fresh");
    await decide("restaurants", ref, "approve", 0);
    assert.equal(
      (await shopping("storefront", { ref })).info.instructions,
      undefined,
    );
    const myDish = mine.meals[0];
    await shopping(
      "add",
      { id: myDish.id, revision: 1, qty: 1, extras: [0, 1] },
      400,
    );
    assert.equal(
      (
        await shopping("availability", {
          ref,
          ids: [myDish.id],
          available: false,
        })
      ).count,
      1,
    );
    await shopping("save", { ...myDish, revision: 2, archived: true });
    assert.equal(
      (await shopping("menu")).meals.some((m) => m.ref === ref),
      false,
    );
    await google(data.email);
    await shopping("settings", { ref }, 400);
    await shopping("sourceMenu", { ref }, 400);
    await shopping("updateStore", { ...setup, ref, version: 2 }, 400);
    assert.equal(
      (await call("contact", { op: "complaints" })).tickets.length,
      0,
    );

    const student = "owner@student.example.edu";
    await google(student, 200, "restaurant");
    assert.equal((await call("profile")).user.business, true);
    const requestRole = (to) => call("preferences", { op: "requestRole", to });
    const acct = (await call("profile")).user.id;
    await requestRole("customer");
    assert.equal((await inbox())[0].destination, "/settings");
    await call("preferences", { op: "requestRole", to: "customer" }, "", 400);
    await google(student);
    assert.equal((await call("profile")).user.business, true);
    const changeRole = (decision, previous, status = 200) =>
      call(
        "admin",
        { category: "account", target: acct, decision, previous },
        "",
        status,
      );
    await changeRole("approve", 1, 403);
    await google("admin@gmail.com");
    await changeRole("approve", 1);
    await changeRole("approve", 1, 400);
    await google(student, 200, "restaurant");
    assert.equal((await call("profile")).user.business, false);
    await call("stores", {}, "", 400);
    await requestRole("restaurant");
    await google("admin@gmail.com");
    await changeRole("reject", 2);
    await google(student);
    assert.equal((await call("profile")).user.requestState, "rejected");
    await requestRole("restaurant");
    await google("admin@gmail.com");
    await changeRole("approve", 2, 400);
    await changeRole("approve", 3);
    await google(student);
    assert.equal((await call("profile")).user.business, true);
    await require("./growth-test.cjs")({ db, call, google, reference, meal });
    console.log("FoodCentive integration tests passed");
  } finally {
    server.close();
    await db.close();
  }
});
