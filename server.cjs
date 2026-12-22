const { createServer } = require("node:http");
const { db, ready, one, many, run } = require("./database.cjs");
const { randomUUID } = require("node:crypto");
const { createReadStream, statSync } = require("node:fs");
const path = require("node:path");
const { createHash, randomBytes } = require("node:crypto");
const secret = () => randomBytes(24).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const invalid = (error) => ({ error });
const clean = (s, max) =>
  typeof s === "string" && s.trim().length <= max ? s.trim() : "";
function video(value) {
  try {
    const u = new URL(clean(value, 500));
    if (u.protocol !== "https:" || u.username || u.password || u.port) return;
    const host = u.hostname.replace(/^(www|m)\./, "");
    const p = u.pathname.replace(/\/$/, "");
    if (host === "instagram.com" && /^\/(reel|p)\/[\w-]+$/.test(p))
      return "https://www.instagram.com/reel/" + p.split("/")[2] + "/";
    if (host === "tiktok.com" && /^\/@[\w.]+\/video\/\d+$/.test(p))
      return "https://www.tiktok.com" + p;
    const id =
      host === "youtu.be"
        ? p.slice(1)
        : host === "youtube.com"
          ? p === "/watch"
            ? u.searchParams.get("v")
            : p.match(/^\/shorts\/(.+)$/)?.[1]
          : null;
    if (id && /^[\w-]{11}$/.test(id)) return "https://youtu.be/" + id;
  } catch {}
}
function validDay(day) {
  return (
    typeof day === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().startsWith(day)
  );
}
const { scrypt, timingSafeEqual } = require("node:crypto");
const derive = require("node:util").promisify(scrypt);
const attempts = new Map();
async function customerApi(route, data, req, res) {
  const token =
    /(?:^|;\s*)fc_session=([\w-]+)/.exec(req.headers.cookie || "")?.[1] || "";
  const digest = hash(token);
  const me =
    !token || ["browse", "discover"].includes(route)
      ? undefined
      : await one(
          "SELECT id,name,email FROM customers JOIN sessions ON customer=id WHERE digest=$1 AND expires>$2",
          digest,
          Date.now(),
        );
  function cookie(value, age) {
    res.setHeader(
      "Set-Cookie",
      "fc_session=" +
        value +
        "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
        age +
        (req.socket?.encrypted ||
        process.env.NODE_ENV === "production" ||
        req.headers["x-forwarded-proto"] === "https"
          ? "; Secure"
          : ""),
    );
  }
  if (route === "logout") {
    await run("DELETE FROM sessions WHERE digest=$1", digest);
    cookie("", 0);
    return {};
  }
  if (route === "signup" || route === "login") {
    const ip =
      req.headers["x-vercel-forwarded-for"] && process.env.VERCEL
        ? req.headers["x-vercel-forwarded-for"]
        : req.socket?.remoteAddress;
    const now = Date.now();
    for (const [address, a] of attempts)
      if (a.until <= now) attempts.delete(address);
    const a = attempts.get(ip) || { count: 0, until: now + 60000 };
    attempts.set(ip, a);
    if (++a.count > 30)
      return invalid("Too many attempts. Try again in one minute.");
    const email = clean(data.email, 160).toLowerCase(),
      name = clean(data.name, 60);
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof data.password !== "string" ||
      data.password.length < 10 ||
      data.password.length > 128
    )
      return invalid(
        "Enter a valid email and a password of 10–128 characters.",
      );
    const existing = await one("SELECT * FROM customers WHERE email=$1", email);
    const salt = existing?.salt || secret();
    const verifier = await derive(data.password, salt, 64);
    let id = existing?.id;
    if (route === "signup") {
      if (!name) return invalid("Enter your name.");
      const row = await run(
        "INSERT INTO customers(email,name,salt,verifier) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",
        email,
        name,
        salt,
        verifier,
      );
      if (!row.changes)
        return invalid("Email already registered. Please sign in.");
      id = row.rows[0].id;
    } else if (!existing || !timingSafeEqual(verifier, existing.verifier))
      return invalid("Check your email and password.");
    const next = secret();
    await run(
      "DELETE FROM sessions WHERE expires<=$1 OR digest=$2",
      now,
      digest,
    );
    await run(
      "INSERT INTO sessions VALUES($1,$2,$3)",
      hash(next),
      id,
      now + 604800000,
    );
    cookie(next, 604800);
    return { signedIn: true };
  }
  if (route === "profile")
    return {
      user: me
        ? {
            ...me,
            likes: (
              await many("SELECT story FROM likes WHERE customer=$1", me.id)
            ).map((r) => r.story),
            entries: await many(
              "SELECT title,restaurant,status,url FROM entries e JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign JOIN applications a ON a.reference=c.ref WHERE e.customer=$1 ORDER BY e.id DESC",
              me.id,
            ),
          }
        : null,
    };
  if (route === "browse")
    return {
      restaurants: await many(
        "SELECT reference AS ref,restaurant,area FROM applications JOIN owners ON reference=ref WHERE approved=1 ORDER BY restaurant",
      ),
      stories: await many(
        "SELECT e.id,e.url,c.title,c.ref,a.restaurant,a.area,(SELECT count(*) FROM likes WHERE story='video-'||e.id) AS score FROM entries e JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign JOIN applications a ON a.reference=c.ref JOIN owners o ON o.ref=c.ref WHERE e.status='Approved' AND o.approved=1 ORDER BY score DESC,e.id DESC",
      ),
    };
  if (["like", "verify", "submit", "status"].includes(route) && !me) {
    res.statusCode = 401;
    return invalid("Sign in to continue.");
  }
  if (route === "like") {
    const story = clean(data.story, 64);
    if (
      !/^sample-[0-5]$/.test(story) &&
      !(
        /^video-\d+$/.test(story) &&
        (await one(
          "SELECT id FROM entries WHERE id=$1 AND status='Approved'",
          Number(story.slice(6)),
        ))
      )
    )
      return invalid("Video unavailable.");
    await run(
      data.liked
        ? "INSERT INTO likes(customer,story) VALUES($1,$2) ON CONFLICT DO NOTHING"
        : "DELETE FROM likes WHERE customer=$1 AND story=$2",
      me.id,
      story,
    );
    return { liked: !!data.liked };
  }
  return api(route, data, req.headers.authorization || "", me);
}

async function api(route, data, key, me) {
  const now = new Date(),
    today = new Date(+now + 3600000).toISOString().slice(0, 10);
  if (route === "restaurants") return register(data);
  const select =
    "SELECT c.*,a.restaurant,a.area FROM campaigns c JOIN applications a ON a.reference=c.ref";
  if (route === "discover")
    return {
      campaigns: await many(
        select + ' WHERE $1 BETWEEN start AND "end" ORDER BY id DESC',
        today,
      ),
    };
  if (["verify", "submit", "status"].includes(route)) {
    const code = clean(data.code, 32).toUpperCase();
    const row = await one(
      select + " JOIN receipts r ON r.campaign=c.id WHERE r.code=$1",
      code,
    );
    if (!row) return invalid("Check your purchase code.");
    const entry = await one(
      "SELECT status,customer FROM entries WHERE code=$1",
      code,
    );
    if (route === "status")
      return entry?.customer === me.id
        ? { status: entry.status }
        : invalid("No submission on this account.");
    if (entry) return invalid("Already submitted. Choose Check status.");
    if (today < row.start || today > row.end)
      return invalid("This campaign is closed.");
    if (route === "verify") return { campaign: row };
    const url = video(data.url),
      email = me.email;
    if (!url)
      return invalid(
        "Use a direct TikTok video, Instagram Reel or YouTube link.",
      );
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return invalid("Enter your email address.");
    if (
      !validDay(data.published) ||
      data.published < row.start ||
      data.published > today
    )
      return invalid(
        "The video must be published during this campaign, by today.",
      );
    if (
      !(
        await run(
          "INSERT INTO entries(code,url,email,published,created,customer) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
          code,
          url,
          email,
          data.published,
          now.toISOString(),
          me.id,
        )
      ).changes
    )
      return invalid("That video or code has already been used.");
    return { status: "Pending" };
  }
  const owner = await one(
    "SELECT ref,approved FROM owners WHERE digest=$1",
    hash(key),
  );
  if (!owner) return invalid("Check your private restaurant key.");
  const { ref, approved } = owner;
  if (route === "dashboard")
    return {
      ...owner,
      ...(await one(
        "SELECT restaurant,area FROM applications WHERE reference=$1",
        ref,
      )),
      campaigns: await many(
        "SELECT * FROM campaigns WHERE ref=$1 ORDER BY id DESC",
        ref,
      ),
      entries: await many(
        'SELECT e.id,e.email,e.url,e.status,e.published,c.title,c.start,c."end",r.receipt FROM entries e JOIN receipts r ON e.code=r.code JOIN campaigns c ON r.campaign=c.id WHERE c.ref=$1 ORDER BY e.id DESC',
        ref,
      ),
    };
  if (!approved) return invalid("Restaurant approval is pending.");
  if (route === "create") {
    const { start, end } = data,
      title = clean(data.title, 80),
      terms = clean(data.terms, 500);
    if (
      !title ||
      !terms ||
      !validDay(start) ||
      !validDay(end) ||
      start < today ||
      end < start
    )
      return invalid(
        "Enter a title, reward rules and valid dates starting today or later.",
      );
    return {
      id: (
        await run(
          'INSERT INTO campaigns(ref,title,terms,start,"end") VALUES($1,$2,$3,$4,$5) RETURNING id',
          ref,
          title,
          terms,
          start,
          end,
        )
      ).rows[0].id,
    };
  }
  if (route === "issue") {
    const receipt = clean(data.receipt, 64).toUpperCase();
    if (
      !receipt ||
      !(await one(
        'SELECT id FROM campaigns WHERE ref=$1 AND id=$2 AND $3 BETWEEN start AND "end"',
        ref,
        data.id,
        today,
      ))
    )
      return invalid("Enter a receipt number for an active campaign.");
    if (
      await one(
        "SELECT code FROM receipts JOIN campaigns ON campaigns.id=campaign WHERE ref=$1 AND receipt=$2",
        ref,
        receipt,
      )
    )
      return invalid("Receipt already used.");
    const code = randomBytes(8).toString("hex").toUpperCase();
    const issued = await run(
      "INSERT INTO receipts VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
      code,
      data.id,
      receipt,
      now.toISOString(),
      ref,
    );
    if (!issued.changes) return invalid("Receipt already used.");
    return { code };
  }
  if (route === "review" && ["Approved", "Rejected"].includes(data.status)) {
    if (
      (
        await run(
          "UPDATE entries SET status=$1 WHERE id=$2 AND status='Pending' AND code IN (SELECT code FROM receipts JOIN campaigns ON campaigns.id=campaign WHERE ref=$3)",
          data.status,
          data.id,
          ref,
        )
      ).changes
    )
      return { status: data.status };
  }
  return invalid("Request unavailable.");
}

async function register(data) {
  const fields = {
    restaurant: 100,
    area: 80,
    contact: 80,
    phone: 24,
    email: 160,
  };
  for (const [key, max] of Object.entries(fields)) {
    if (
      typeof data?.[key] !== "string" ||
      !data[key].trim() ||
      data[key].length > max
    )
      return { error: "Please complete all five fields." };
    data[key] = data[key].trim();
  }
  const { restaurant, area, contact } = data;
  const phone = data.phone.replace(/[ ()-]/g, "").replace(/^0/, "+234");
  if (!/^\+234[789]\d{9}$/.test(phone))
    return { error: "Enter a Nigerian mobile number, such as 0801 234 5678." };
  const email = data.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: "Enter a valid email address." };
  const reference = "FC-" + randomUUID().slice(0, 13).toUpperCase(),
    key = secret();
  const linked = await one(
    "WITH added AS (INSERT INTO applications(reference,restaurant,area,contact,phone,email) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING reference) INSERT INTO owners(ref,digest) SELECT reference,$7 FROM added RETURNING ref",
    reference,
    restaurant,
    area,
    contact,
    phone,
    email,
    hash(key),
  );
  if (!linked)
    return invalid("Already registered. Sign in with your restaurant key.");
  return { reference, key };
}
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  svg: "image/svg+xml",
  css: "text/css",
  jpg: "image/jpeg",
  mp4: "video/mp4",
  webmanifest: "application/manifest+json",
};
const server = createServer(async (req, res) => {
  const file = req.url.split("?")[0].slice(1) || "index.html";
  const reply = (code, value) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  };
  try {
    if (file.startsWith("api/")) {
      if (req.method === "GET" && ["api/browse", "api/discover"].includes(file))
        return reply(200, await customerApi(file.slice(4), {}, req, res));
      if (req.method !== "POST") return reply(405, {});
      if (req.headers["content-type"]?.split(";")[0] !== "application/json")
        return reply(415, {});
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 4096) return reply(413, {});
      }
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return reply(400, { error: "Invalid submission." });
      }
      if (!data || typeof data !== "object") return reply(400, {});
      const result = await customerApi(file.slice(4), data, req, res);
      return reply(
        result.error ? (res.statusCode === 401 ? 401 : 400) : 200,
        result,
      );
    }
    if (!["GET", "HEAD"].includes(req.method)) return reply(405, {});
    const asset = /^assets\/[a-zA-Z0-9_-]+\.(js|css|jpg|svg|mp4)$/.test(file);
    const page = [
      "index.html",
      "discover",
      "profile",
      "restaurant",
      "trending",
      "campaigns",
      "dashboard",
      "explore.html",
    ].includes(file);
    if (
      !page &&
      !asset &&
      !["manifest.webmanifest", "favicon.svg"].includes(file)
    )
      return reply(404, {});
    const name = page ? "index.html" : file;
    const target = path.join(__dirname, "dist", name);
    const stat = statSync(target, { throwIfNoEntry: false });
    if (!stat?.isFile()) return reply(404, {});
    const range =
      name.endsWith(".mp4") && req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]),
        end = Math.min(Number(range[2] || stat.size - 1), stat.size - 1);
      if (start > end) return reply(416, {});
      res.writeHead(206, {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Range": "bytes " + start + "-" + end + "/" + stat.size,
        "Content-Length": end - start + 1,
        "Cache-Control": "public, max-age=31536000, immutable",
      });
      if (req.method === "HEAD") return res.end();
      return createReadStream(target, { start, end })
        .on("error", () => res.destroy())
        .pipe(res);
    }
    res.writeHead(200, {
      "Content-Type": types[name.split(".").pop()],
      "Content-Length": stat.size,
      "Cache-Control": asset
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(target)
      .on("error", () => res.destroy())
      .pipe(res);
  } catch {
    reply(500, {});
  }
});
if (require.main === module) {
  async function start() {
    await ready;
    if (process.argv[2] === "--approve")
      console.log(
        (
          await run(
            "UPDATE owners SET approved=1 WHERE ref=$1",
            process.argv[3],
          )
        ).changes,
        "approved",
      );
    else if (process.argv.includes("--list"))
      console.table(
        await many("SELECT * FROM applications ORDER BY submitted DESC"),
      );
    else
      return server.listen(
        Number(process.env.PORT || 4173),
        process.env.HOST || "127.0.0.1",
        () => console.log("FoodCentive listening on", server.address()),
      );
    await (db.end?.() ?? db.close());
  }
  start().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
module.exports = { server, db, ready, customerApi };
