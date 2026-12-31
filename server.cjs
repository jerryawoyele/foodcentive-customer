const { cities, suggest } = require("./geo.cjs");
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
const { identify, clientId } = require("./identity.cjs");
const { adminApi, isAdmin } = require("./admin.cjs");

function business(me) {return isAdmin(me)||me?.account_type==="restaurant"}
async function customerApi(route, data, req, res) {
  const token =
    /(?:^|;\s*)fc_session=([\w-]+)/.exec(req.headers.cookie || "")?.[1] || "";
  const digest = hash(token);
  const me =
    !token || ["browse", "discover"].includes(route)
      ? undefined
      : await one(
          "SELECT id,name,email,account_type,role_request,request_state,google_verified,handle,bio,color,area,prompt_area,bag,autoplay,reduce_motion FROM customers JOIN sessions ON customer=id WHERE digest=$1 AND expires>$2 AND NOT suspended AND (google_sub IS NOT NULL OR email_verified)",
          digest,
          Date.now(),
        );
  if(route==="contact"){
    if(data.op==="complaints"){
      if(!me)return invalid("Sign in to view your complaints.")
      return {tickets:await many("SELECT id,message,created FROM support_messages WHERE customer_id=$1 ORDER BY id DESC LIMIT 30",me.id)}
    }
    if(data.op==="complain"){
      const email=me?.email||clean(data.email,160).toLowerCase(),message=clean(data.message,900)
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||message.length<8||!["Order","Restaurant","Wallet","Campaign","Account","Other"].includes(data.topic))return invalid("Choose a topic, enter a valid email and explain what happened.")
      return await one("INSERT INTO support_messages(email,message,customer_id) SELECT $1,$2,$3 WHERE (SELECT count(*) FROM support_messages WHERE email=$1 AND created>now()-interval '1 hour')<5 RETURNING id",email,"Complaint · "+data.topic+" — "+message,me?.id||null)||invalid("Please wait before submitting again.")
    }
    if(data.inbox){
      if(!isAdmin(me)){res.statusCode=403;return invalid("Administrator access required.")}
      return {messages:await many("SELECT id,email,message,created FROM support_messages ORDER BY id DESC LIMIT 100")}
    }
    const email=clean(data.email,160).toLowerCase(),message=clean(data.message,1000)
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||message.length<8) return invalid("Check your email and message.")
    return (await one("INSERT INTO support_messages(email,message) SELECT $1,$2 WHERE (SELECT count(*) FROM support_messages WHERE email=$1 AND created>now()-interval '1 hour')<5 RETURNING id",email,message)) || invalid("Please wait before sending more messages.")
  }
  if(route==="shop" && data.op==="sourceMenu" && isAdmin(me))
    return await one("SELECT menu_file FROM applications WHERE reference=$1 AND menu_file IS NOT NULL",data.ref)||invalid("No menu attached.");
  if(route==="growth")return require("./growth.cjs")(data,me,res);
  if(route==="wallet") return require("./wallet.cjs").wallet(me,data,req);
  if (route === "notifications") {
    if (!me) {res.statusCode=401;return invalid("Sign in to view notifications.")}
    const restaurantInbox = data.restaurant === true;
    if (restaurantInbox && !business(me)) {res.statusCode=403;return invalid("Restaurant account required.")}
    const scope = restaurantInbox
      ? "store_ref IN (SELECT ref FROM owners WHERE manager=$1 AND approved=1)"
      : "store_ref IS NULL";
    if (data.read !== undefined) {
      if (!Number.isSafeInteger(data.read) || data.read<1) return invalid("Invalid notification.");
      return await one("UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE customer=$1 AND id=$2 AND "+scope+" RETURNING id",me.id,data.read) || invalid("Notification not found.");
    }
    return {items:await many("SELECT id,message,destination,created,read_at IS NULL AS unread FROM notifications WHERE customer=$1 AND "+scope+" ORDER BY (read_at IS NULL) DESC,id DESC LIMIT 30",me.id)};
  }
  if (route === "shop") return require("./shop.cjs")(data, me, business(me));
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
  if (route === "google-config") {
    const nonce = secret();
    res.setHeader(
      "Set-Cookie",
      "fc_nonce=" +
        nonce +
        "; HttpOnly; SameSite=Strict; Max-Age=600; Path=/" +
        (process.env.VERCEL || req.socket?.encrypted ? "; Secure" : ""),
    );
    return { clientId, nonce: hash(nonce) };
  }
  if (route === "admin") return adminApi(me, data, res);

  if (route === "email-start")
    return require("./email.cjs").requestCode(data, req, res);
  if (route === "google" || route === "email-confirm") {
    const challenge = /(?:^|;\s*)fc_nonce=([\w-]+)/.exec(
      req.headers.cookie || "",
    )?.[1];
    const user =
      route === "email-confirm"
        ? await require("./email.cjs").verifyCode(data, req)
        : challenge && (await identify(data.credential, hash(challenge),data.accountType==="restaurant"?"restaurant":"customer",clean(data.invite,12)));
    if (!user)
      return invalid(
        route === "email-confirm"
          ? "Invalid or expired code. Try again or request a new code."
          : "Google sign-in failed or this account is unavailable. Try again.",
      );
    const id = user.id,
      now = Date.now();
    const next = secret();
    await run(
      "DELETE FROM sessions WHERE expires<=$1 OR digest=$2",
      now,
      digest,
    );
    await run(
      "INSERT INTO sessions(digest,customer,expires,google_verified,email_verified) VALUES($1,$2,$3,$4,$5)",
      hash(next),
      id,
      now + 604800000,
      user.authoritative,
      route === "email-confirm",
    );
    cookie(next, 604800);
    res.setHeader("Set-Cookie", [
      res.getHeader("Set-Cookie"),
      (route === "email-confirm" ? "fc_email" : "fc_nonce") +
        "=; HttpOnly; SameSite=Strict; Max-Age=0; Path=/" +
        (process.env.VERCEL || req.socket?.encrypted ? "; Secure" : ""),
    ]);
    return { signedIn: true };
  }
  if (
    ["save-profile", "preferences", "logout-all", "area", "spending"].includes(
      route,
    ) &&
    !me
  ) {
    res.statusCode = 401;
    return invalid("Sign in to continue.");
  }

  if (route === "logout-all") {
    await run("DELETE FROM sessions WHERE customer=$1", me.id);
    cookie("", 0);
    return {};
  }
  if(route==="preferences"&&data.op==="requestRole"){
    const desired=me.account_type==="restaurant"?"customer":"restaurant"
    if(data.to!==desired||isAdmin(me))return invalid("Check your current account type.")
    return await one("UPDATE customers SET role_request=$1,request_state='pending',request_number=request_number+1 WHERE id=$2 AND account_type<>$1 AND request_state IS DISTINCT FROM 'pending' RETURNING request_state",desired,me.id)||invalid("A request is already pending. Refresh your settings.")
  }
  if (route === "preferences") {
    if (
      typeof data.autoplay !== "boolean" ||
      typeof data.motion !== "boolean" ||
      !(data.area === "" || cities.includes(data.area))
    )
      return invalid("Check your preferences.");
    await run(
      "UPDATE customers SET autoplay=$1,reduce_motion=$2,area=$3 WHERE id=$4",
      data.autoplay,
      data.motion,
      data.area,
      me.id,
    );
    return { saved: true };
  }
  if (route === "area") {
    if (data.promptShown === true) {
      await run("UPDATE customers SET prompt_area=FALSE WHERE id=$1", me.id);
      return { saved: true };
    }
    if (data.suggest === true) {
      return {
        suggestion: suggest(
          req.headers["x-vercel-ip-city"],
          req.headers["x-vercel-ip-country-region"],
          req.headers["x-vercel-ip-country"],
        ),
      };
    }
    if (data.area !== "" && !cities.includes(data.area))
      return invalid("Choose a Lagos local government.");
    await run(
      "UPDATE customers SET area=$1,prompt_area=FALSE WHERE id=$2",
      data.area,
      me.id,
    );
    return { saved: true };
  }
  if (route === "save-profile") {
    const name = clean(data.name, 60),
      handle = clean(data.handle, 25).toLowerCase(),
      bio = clean(data.bio, 160);
    if (
      !name ||
      !/^([a-z][a-z0-9_]{2,24})?$/.test(handle) ||
      /^user_\d+$/.test(handle) ||
      !Number.isInteger(data.color) ||
      data.color < 0 ||
      data.color > 4 ||
      typeof data.bio !== "string" ||
      data.bio.length > 160
    )
      return invalid(
        "Use a name and a 3–25 character username starting with a letter, or leave username blank.",
      );
    try {
      await run(
        "UPDATE customers SET name=$1,handle=$2,bio=$3,color=$4 WHERE id=$5",
        name,
        handle || null,
        bio,
        data.color,
        me.id,
      );
    } catch (e) {
      if (e.code === "23505") return invalid("That username is taken.");
      throw e;
    }
    return { saved: true };
  }
  if (route === "spending") {
    if (
      !Number.isSafeInteger(data.id) ||
      !Number.isSafeInteger(data.spent) ||
      data.spent < 0 ||
      data.spent > 999999999 ||
      !Number.isSafeInteger(data.previous)
    )
      return invalid("Check your spending amount.");
    const saved = await one(
      `WITH changed AS (UPDATE campaigns SET spent=$1 WHERE id=$2 AND spent=$3 AND budget >= $1 AND $1 >= (SELECT coalesce(sum(cash),0) FROM creator_events WHERE campaign=$2 AND state='approved') AND ($4 OR ref IN (SELECT ref FROM owners WHERE manager=$5 AND approved=1)) RETURNING id) INSERT INTO admin_events(actor,category,target,decision) SELECT $5,'campaigns',id::text,$6 FROM changed RETURNING id`,
      data.spent,
      data.id,
      data.previous,
      isAdmin(me),
      me.id,
      "Recorded ₦" + data.spent + " spent",
    );
    return (
      saved || invalid("Check the budget or refresh to get the latest balance.")
    );
  }
  if (route === "profile")
    return {
      user: me
        ? {
            id: me.id,
            email: me.email,
            name: me.name,
            handle: me.handle,
            bio: me.bio,
            color: me.color,
            area: me.area,
            bagCount: me.bag.reduce((n, l) => n + l.qty, 0),
            promptArea: me.prompt_area && !me.area,
            autoplay: me.autoplay,
            motion: me.reduce_motion,
            admin: isAdmin(me),
            owned: isAdmin(me)
              ? (
                  await many(
                    "SELECT target FROM admin_events WHERE actor=$1 AND category='campaigns' AND decision='create'",
                    me.id,
                  )
                ).map((r) => Number(r.target))
              : [],
            business: business(me),accountType:me.account_type,requestedType:me.role_request,requestState:me.request_state,
            joins: await many(
              'SELECT campaign,decision,purchased,title,c."end" AS closes FROM receipts JOIN campaigns c ON c.id=campaign WHERE buyer=$1 ORDER BY issued DESC',
              me.id,
            ),
            likes: (
              await many("SELECT story FROM likes WHERE customer=$1", me.id)
            ).map((r) => r.story),
            entries: await many(
              "SELECT e.id,e.meal,c.ref,c.id campaign,title,COALESCE(restaurant,'FoodCentive') restaurant,status,url FROM entries e JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign LEFT JOIN applications a ON a.reference=c.ref WHERE e.customer=$1 ORDER BY e.id DESC",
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
        "SELECT e.id,e.meal,e.url,c.title,c.ref,COALESCE(a.restaurant,'FoodCentive') restaurant,COALESCE(a.area,'Social') area,(c.artwork IS NOT NULL) has_artwork,c.id campaign,(SELECT count(*) FROM likes WHERE story='video-'||e.id) AS score FROM entries e JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign LEFT JOIN applications a ON a.reference=c.ref LEFT JOIN owners o ON o.ref=c.ref WHERE e.status='Approved' AND (c.ref IS NULL OR o.approved=1) AND NOT c.paused AND NOT EXISTS (SELECT 1 FROM customers u WHERE u.id=e.customer AND u.suspended) ORDER BY score DESC,e.id DESC",
      ),
    };
  if (
    ["like", "join", "stores", "proof-review", "submit", "status"].includes(
      route,
    ) &&
    !me
  ) {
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

  if (route === "claim" && business(me) && key) {
    const linked = await one(
      "UPDATE owners SET manager=$1,digest=NULL FROM applications WHERE manager IS NULL AND reference=ref AND lower(applications.email)=$2 AND digest=$3 RETURNING ref",
      me.id,
      me.email,
      hash(key),
    );
    return (
      linked || invalid("Use your registered email and original key.")
    );
  }
  if (route === "stores" && !business(me))
    return invalid("Restaurant account required.");
  if (route === "stores")
    return {
      stores: await many(
        "SELECT ref,restaurant,area,approved FROM owners JOIN applications ON reference=ref WHERE manager=$1 ORDER BY submitted DESC",
        me.id,
      ),
    };
  if (route === "restaurants") {
    if (!business(me) || me.email !== clean(data.email, 160).toLowerCase())
      return invalid("Sign in with the matching restaurant account.");
    return register(data, me.id);
  }
  const select = `SELECT c.id,c.ref,c.title,c.terms,coalesce(cr.video,(cfg.rules->>'videoCash')::int) video_rate,coalesce(cr.sale,(cfg.rules->>'saleCash')::int) sale_rate,c.start,c."end",c.paused,c.asset,c.budget,c.spent,(c.artwork IS NOT NULL) AS has_artwork,COALESCE(a.restaurant,'FoodCentive') restaurant,COALESCE(a.area,'Social') area FROM campaigns c CROSS JOIN creator_config cfg LEFT JOIN creator_rates cr ON cr.campaign=c.id LEFT JOIN applications a ON a.reference=c.ref LEFT JOIN owners o ON o.ref=c.ref WHERE (c.ref IS NULL OR o.approved=1) AND NOT c.paused AND $1 BETWEEN start AND "end"`;
  if (route === "discover")
    return { campaigns: await many(select + " ORDER BY id DESC", today) };
  if (route === "join" || route === "submit") {
    if (!Number.isSafeInteger(data.id))
      return invalid("Select an active campaign.");
    const row = await one(select + " AND c.id=$2", today, data.id);
    if (!row) return invalid("This campaign is closed.");
    if (route === "join") {
      const photo = row.ref ? clean(data.photo, 2900000) : null;
      if (row.ref) {
        if (
          !validDay(data.purchased) ||
          data.purchased < row.start ||
          data.purchased > today
        )
          return invalid(
            "Purchase must be within this campaign and no later than today.",
          );
        if (
          !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]{100,}={0,2}$/.test(
            photo,
          )
        )
          return invalid("Upload a clear receipt photo.");
      }
      const decision = row.ref ? "Pending" : "Approved";
      const saved = await one(
        `INSERT INTO receipts(code,campaign,receipt,issued,owner_ref,buyer,photo,purchased,decision) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING decision`,
        secret(),
        row.id,
        photo ? hash(Buffer.from(photo.split(",")[1], "base64")) : null,
        now.toISOString(),
        row.ref,
        me.id,
        photo,
        row.ref ? data.purchased : null,
        decision,
      );
      return (
        saved ||
        invalid(
          "Already joined or receipt already used. Refresh to check your status.",
        )
      );
    }
    const proof = await one(
      "SELECT code,purchased FROM receipts WHERE buyer=$1 AND campaign=$2 AND decision='Approved'",
      me.id,
      row.id,
    );
    if (!proof)
      return invalid(
        "Join first. Restaurant entries require an approved receipt.",
      );
    const code = proof.code;
    if (data.published < proof.purchased)
      return invalid("Publish on or after the purchase date.");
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
      return invalid("That video or entry has already been used.");
    return { status: "Pending" };
  }
  if (route === "proof" && isAdmin(me)) {
    return (
      (await one(
        "SELECT photo FROM receipts WHERE code=$1 AND photo IS NOT NULL",
        data.code,
      )) || invalid("Receipt unavailable.")
    );
  }
  const editing = route === "social" && data.id !== undefined;
  const social = route === "social" && isAdmin(me);
  if (editing && (!social || !Number.isSafeInteger(data.id)))
    return invalid("Only the creating admin can edit this campaign.");
  if (!social && !business(me))
    return invalid("Sign in with a restaurant account.");
  const owner = social
    ? { ref: null, approved: 1 }
    : await one(
        "SELECT ref,approved FROM owners WHERE manager=$1 AND ref=$2",
        me?.id || null,
        data.ref || "",
      );
  if (!owner) return invalid("Sign in to the restaurant account.");
  const { ref, approved } = owner;
  if (route === "proof")
    return (
      (await one(
        "SELECT photo FROM receipts WHERE owner_ref=$1 AND code=$2 AND photo IS NOT NULL",
        ref,
        data.code,
      )) || invalid("Receipt unavailable.")
    );
  if (
    route === "proof-review" &&
    approved === 1 &&
    ["Approved", "Rejected"].includes(data.status)
  ) {
    return (
      (await one(
        `UPDATE receipts r SET decision=$1,receipt=CASE WHEN $1='Rejected' THEN NULL ELSE receipt END WHERE owner_ref=$2 AND code=$3 AND decision='Pending' AND EXISTS(SELECT 1 FROM campaigns c WHERE c.id=r.campaign AND c.ref=$2 AND NOT paused AND $4 BETWEEN start AND "end" AND r.purchased BETWEEN start AND $4) RETURNING decision`,
        data.status,
        ref,
        data.code,
        today,
      )) || invalid("Receipt already reviewed or campaign closed.")
    );
  }
  if (route === "dashboard")
    return {
      ...owner,
      proofs: await many(
        "SELECT code,purchased,title,start,c.\"end\" FROM receipts r JOIN campaigns c ON c.id=r.campaign WHERE owner_ref=$1 AND decision='Pending' ORDER BY issued",
        ref,
      ),
      ...(await one(
        "SELECT restaurant,area FROM applications WHERE reference=$1",
        ref,
      )),
      campaigns: await many(
        "SELECT * FROM campaigns WHERE ref=$1 ORDER BY id DESC",
        ref,
      ),
      entries: await many(
        'SELECT e.id,e.email,e.url,e.status,e.published,c.title,c.start,c."end",r.purchased receipt FROM entries e JOIN receipts r ON e.code=r.code JOIN campaigns c ON r.campaign=c.id WHERE c.ref=$1 ORDER BY e.id DESC',
        ref,
      ),
    };
  if (approved !== 1) return invalid("Restaurant approval is pending.");
  if (route === "create" || social) {
    const { start, end } = data,
      title = clean(data.title, 80),
      terms = clean(data.terms, 500);
    if (
      !title ||
      !terms ||
      !validDay(start) ||
      !validDay(end) ||
      (!editing && start < today) ||
      end < start
    )
      return invalid(
        "Enter a title, reward rules and valid dates starting today or later.",
      );

    if (
      !Number.isSafeInteger(data.budget) ||
      data.budget < 1 ||
      data.budget > 999999999
    )
      return invalid("Enter a positive whole-naira budget up to ₦999,999,999.");

    let artwork = null;
    if (social && data.artwork != null) {
      if (
        typeof data.artwork !== "string" ||
        data.artwork.length > 2850000 ||
        !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.artwork)
      )
        return invalid("Choose a valid artwork image.");
      try {
        const bytes = Buffer.from(data.artwork.split(",")[1], "base64");
        const jpeg = require("jpeg-js");
        const image = jpeg.decode(bytes, {
          maxResolutionInMP: 5,
          maxMemoryUsageInMB: 96,
          tolerantDecoding: false,
        });
        artwork = jpeg.encode(image, 90).data;
        if (artwork.length > 3000000) throw Error();
      } catch {
        return invalid("Could not read the artwork. Try a smaller image.");
      }
    }

    if (editing) {
      const row = await one(
        `WITH changed AS (
UPDATE campaigns c SET title=$1,terms=$2,start=$3,"end"=$4,budget=$5,
artwork=CASE WHEN $6 THEN NULL ELSE COALESCE($7::bytea,artwork) END
WHERE c.id=$8 AND ref IS NULL AND spent<=$5
AND EXISTS (SELECT 1 FROM admin_events WHERE actor=$9 AND category='campaigns' AND decision='create' AND target=c.id::text)
AND (c.start=$3 OR NOT EXISTS(SELECT 1 FROM receipts WHERE campaign=c.id))
AND NOT EXISTS(SELECT 1 FROM receipts r JOIN entries e ON e.code=r.code WHERE r.campaign=c.id AND e.published>$4)
RETURNING id)
INSERT INTO admin_events(actor,category,target,decision) SELECT $9,'campaigns',id::text,'edit' FROM changed RETURNING target`,
        title,
        terms,
        start,
        end,
        data.budget,
        data.removeArt === true,
        artwork,
        data.id,
        me.id,
      );
      return (
        row ||
        invalid(
          "Only the creating admin can edit. Keep the original start after joins, cover all publication dates and budget for recorded spending.",
        )
      );
    }
    return one(
      `WITH created AS (INSERT INTO campaigns(ref,title,terms,start,"end",artwork,budget) VALUES($1,$2,$3,$4,$5,$6,$8) RETURNING id), logged AS (INSERT INTO admin_events(actor,category,target,decision) SELECT $7,'campaigns',id::text,'create' FROM created WHERE $1::text IS NULL) SELECT id FROM created`,
      ref,
      title,
      terms,
      start,
      end,
      artwork,
      me?.id || null,
      data.budget,
    );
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

async function register(data, manager) {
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
  const reference = "FC-" + randomUUID().slice(0, 13).toUpperCase();
  const linked = await one(
    "WITH added AS (INSERT INTO applications(reference,restaurant,area,contact,phone,email) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING reference) INSERT INTO owners(ref,digest,manager) SELECT reference,NULL,$7 FROM added RETURNING ref",
    reference,
    restaurant,
    area,
    contact,
    phone,
    email,
    manager,
  );
  if (!linked) return invalid("Already registered. Open your dashboard.");
  return { reference };
}

async function serveArtwork(req, res) {
  const id = new URL(req.url, "https://localhost").searchParams.get("id");
  const today = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  const row =
    /^[1-9]\d{0,8}$/.test(id || "") &&
    (await one(
      `SELECT artwork FROM campaigns WHERE id=$1 AND ref IS NULL AND NOT paused AND $2 BETWEEN start AND "end"`,
      id,
      today,
    ));
  if (!row?.artwork) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=60");
  res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=60");
  res.end(Buffer.from(row.artwork));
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
      if(file==="api/meal-photo" && req.method==="GET")return await require("./merchant.cjs").servePhoto(req,res);
      if (file === "api/artwork" && req.method === "GET")
        return await serveArtwork(req, res);
      if (req.method === "GET" && ["api/browse", "api/discover"].includes(file))
        return reply(200, await customerApi(file.slice(4), {}, req, res));
      if (req.method !== "POST") return reply(405, {});
      if (req.headers["content-type"]?.split(";")[0] !== "application/json")
        return reply(415, {});
      if(file==="api/paystack-webhook") return require("./api/paystack-webhook.js")(req,res);
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (
          body.length >
          (["api/join", "api/social", "api/shop"].includes(file) ? 3000000 : 4096)
        )
          return reply(413, {});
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
        result.error
          ? [401, 403].includes(res.statusCode)
            ? res.statusCode
            : 400
          : 200,
        result,
      );
    }
    if (!["GET", "HEAD"].includes(req.method)) return reply(405, {});
    const asset = /^assets\/[a-zA-Z0-9_-]+\.(js|css|jpg|svg|mp4)$/.test(file);
    const page =
      /^campaigns\/\d+\/?$/.test(file) ||
      [
        "index.html",
        "wallet","complaints","orders","checkout","bag","sign-in","terms","privacy","payments","contact","about",
        "menu",
        "restaurant-orders",
        "discover",
        "profile",
        "settings",
        "restaurant",
        "trending",
        "campaigns",
        "admin",
        "dashboard",
        "restaurant-campaigns",
        "explore.html",
      ].includes(file);
    if (
      !page &&
      !asset &&
      !["manifest.webmanifest", "favicon.svg","foodcentive-share.jpg"].includes(file)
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
module.exports = { serveArtwork, server, db, ready, customerApi };
