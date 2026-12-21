const { createServer } = require("node:http");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const { createReadStream, statSync } = require("node:fs");
const path = require("node:path");
const db = new DatabaseSync(
  process.env.DB_PATH || path.join(__dirname, "restaurants.sqlite"),
);
db.exec(`CREATE TABLE IF NOT EXISTS applications (
 reference TEXT PRIMARY KEY, restaurant TEXT, area TEXT, contact TEXT,
 phone TEXT, email TEXT, submitted TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(restaurant,area,phone,email)
)`);
const { createHash, randomBytes } = require("node:crypto");
const secret = () => randomBytes(24).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const run = (sql, ...args) => db.prepare(sql).run(...args);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const many = (sql, ...args) => db.prepare(sql).all(...args);
db.exec(`
CREATE TABLE IF NOT EXISTS owners(ref TEXT PRIMARY KEY, digest TEXT UNIQUE, approved INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS campaigns(id INTEGER PRIMARY KEY, ref TEXT REFERENCES owners(ref), title TEXT, terms TEXT, start TEXT, end TEXT);
CREATE TABLE IF NOT EXISTS receipts(code TEXT PRIMARY KEY, campaign INTEGER REFERENCES campaigns(id), receipt TEXT, issued TEXT, UNIQUE(campaign,receipt));
CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, code TEXT UNIQUE REFERENCES receipts(code), url TEXT UNIQUE, email TEXT, published TEXT, status TEXT DEFAULT 'Pending', created TEXT);
`);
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
function api(route, data, key) {
  const now = new Date(),
    today = new Date(+now + 3600000).toISOString().slice(0, 10);
  if (route === "restaurants") return register(data);
  const select =
    "SELECT c.*,a.restaurant,a.area FROM campaigns c JOIN applications a ON a.reference=c.ref";
  if (route === "discover")
    return {
      campaigns: many(
        select + " WHERE ? BETWEEN start AND end ORDER BY id DESC",
        today,
      ),
    };
  if (["verify", "submit", "status"].includes(route)) {
    const code = clean(data.code, 32).toUpperCase();
    const row = one(
      select + " JOIN receipts r ON r.campaign=c.id WHERE r.code=?",
      code,
    );
    if (!row) return invalid("Check your purchase code.");
    const entry = one("SELECT status FROM entries WHERE code=?", code);
    if (route === "status") return entry || invalid("No video submitted yet.");
    if (entry) return invalid("Already submitted. Choose Check status.");
    if (today < row.start || today > row.end)
      return invalid("This campaign is closed.");
    if (route === "verify") return { campaign: row };
    const url = video(data.url),
      email = clean(data.email, 160).toLowerCase();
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
      !run(
        "INSERT OR IGNORE INTO entries(code,url,email,published,created) VALUES(?,?,?,?,?)",
        code,
        url,
        email,
        data.published,
        now.toISOString(),
      ).changes
    )
      return invalid("That video or code has already been used.");
    return { status: "Pending" };
  }
  const owner = one(
    "SELECT ref,approved FROM owners WHERE digest=?",
    hash(key),
  );
  if (!owner) return invalid("Check your private restaurant key.");
  const { ref, approved } = owner;
  if (route === "dashboard")
    return {
      ...owner,
      ...one("SELECT restaurant,area FROM applications WHERE reference=?", ref),
      campaigns: many(
        "SELECT * FROM campaigns WHERE ref=? ORDER BY id DESC",
        ref,
      ),
      entries: many(
        "SELECT e.id,e.email,e.url,e.status,e.published,c.title,c.start,c.end,r.receipt FROM entries e JOIN receipts r ON e.code=r.code JOIN campaigns c ON r.campaign=c.id WHERE c.ref=? ORDER BY e.id DESC",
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
      id: run(
        "INSERT INTO campaigns(ref,title,terms,start,end) VALUES(?,?,?,?,?)",
        ref,
        title,
        terms,
        start,
        end,
      ).lastInsertRowid,
    };
  }
  if (route === "issue") {
    const receipt = clean(data.receipt, 64).toUpperCase();
    if (
      !receipt ||
      !one(
        "SELECT id FROM campaigns WHERE ref=? AND id=? AND ? BETWEEN start AND end",
        ref,
        data.id,
        today,
      )
    )
      return invalid("Enter a receipt number for an active campaign.");
    if (
      one(
        "SELECT code FROM receipts JOIN campaigns ON campaigns.id=campaign WHERE ref=? AND receipt=?",
        ref,
        receipt,
      )
    )
      return invalid("Receipt already used.");
    const code = randomBytes(8).toString("hex").toUpperCase();
    run(
      "INSERT INTO receipts VALUES(?,?,?,?)",
      code,
      data.id,
      receipt,
      now.toISOString(),
    );
    return { code };
  }
  if (route === "review" && ["Approved", "Rejected"].includes(data.status)) {
    if (
      run(
        "UPDATE entries SET status=? WHERE id=? AND status='Pending' AND code IN (SELECT code FROM receipts JOIN campaigns ON campaigns.id=campaign WHERE ref=?)",
        data.status,
        data.id,
        ref,
      ).changes
    )
      return { status: data.status };
  }
  return invalid("Request unavailable.");
}

const insert = db.prepare(
  "INSERT INTO applications(reference,restaurant,area,contact,phone,email) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",
);
const find = db.prepare(
  "SELECT reference FROM applications WHERE restaurant=? AND area=? AND phone=? AND email=?",
);
function register(data) {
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
  if (find.get(restaurant, area, phone, email))
    return invalid("Already registered. Sign in with your restaurant key.");
  const reference = "FC-" + randomUUID().slice(0, 13).toUpperCase(),
    key = secret();
  db.exec("BEGIN");
  try {
    insert.run(reference, restaurant, area, contact, phone, email);
    run("INSERT INTO owners(ref,digest) VALUES(?,?)", reference, hash(key));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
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
      const result = api(file.slice(4), data, req.headers.authorization || "");
      return reply(result.error ? 400 : 200, result);
    }
    if (!["GET", "HEAD"].includes(req.method)) return reply(405, {});
    const asset = /^assets\/[a-zA-Z0-9_-]+\.(js|css|jpg|svg)$/.test(file);
    const page = [
      "index.html",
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
  if (process.argv[2] === "--approve")
    console.log(
      run("UPDATE owners SET approved=1 WHERE ref=?", process.argv[3]).changes,
      "approved",
    );
  else if (process.argv.includes("--list"))
    console.table(
      db.prepare("SELECT * FROM applications ORDER BY submitted DESC").all(),
    );
  else
    server.listen(
      Number(process.env.PORT || 4173),
      process.env.HOST || "127.0.0.1",
      () => console.log("FoodCentive listening on", server.address()),
    );
}
module.exports = { server, db };
