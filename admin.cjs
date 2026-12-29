const { one, many } = require("./database.cjs");
function isAdmin(user) {
  return !!(
    user?.google_verified &&
    user.email &&
    user.email === process.env.FOODCENTIVE_ADMIN_EMAIL?.trim().toLowerCase()
  );
}
const actions = {
  restaurants: { approve: 1, reject: -1 },
  customers: { suspend: true, restore: false },
  campaigns: { pause: true, resume: false },
  videos: { approve: "Approved", reject: "Rejected" },
};
const updates = {
  restaurants:
    "UPDATE owners SET approved=$1 WHERE ref=$2 AND approved=$3 RETURNING ref",
  customers:
    "UPDATE customers SET suspended=$1 WHERE id=$2 AND suspended=$3 RETURNING id",
  campaigns:
    "UPDATE campaigns SET paused=$1 WHERE id=$2 AND paused=$3 RETURNING id",
  videos: "UPDATE entries SET status=$1 WHERE id=$2 AND status=$3 RETURNING id",
};
async function adminApi(user, data, res) {
  if (!isAdmin(user)) {
    res.statusCode = user ? 403 : 401;
    return {
      error: user ? "Administrator access required." : "Please sign in.",
    };
  }
  const { category, target, decision, previous } = data;
  if (category === "account") {
    if (
      !["approve", "reject"].includes(decision) ||
      !Number.isSafeInteger(target) ||
      target === user.id ||
      !Number.isSafeInteger(previous)
    )
      return { error: "Invalid account request." };
    const result = await one(
      `WITH changed AS (
    UPDATE customers SET account_type=CASE WHEN $1 THEN role_request ELSE account_type END, request_state=CASE WHEN $1 THEN 'approved' ELSE 'rejected' END
    WHERE id=$2 AND request_number=$3 AND request_state='pending' AND NOT suspended RETURNING id,role_request
    ), paused AS (UPDATE owners SET approved=0 WHERE approved=1 AND $1 AND manager IN (SELECT id FROM changed WHERE role_request='customer'))
    INSERT INTO admin_events(actor,category,target,decision) SELECT $4,'account',id::text,$5||' '||role_request FROM changed RETURNING id`,
      decision === "approve",
      target,
      previous,
      user.id,
      decision,
    );
    return result ? { saved: true } : { error: "Request no longer available." };
  }
  if (decision) {
    if (
      !Object.hasOwn(actions, category) ||
      !Object.hasOwn(actions[category], decision)
    )
      return { error: "Unknown decision." };
    if (
      category === "restaurants"
        ? typeof target !== "string"
        : !Number.isSafeInteger(target)
    )
      return { error: "Invalid record." };
    if (category === "customers" && target === user.id)
      return { error: "You cannot suspend your own account." };
    const next = actions[category][decision];
    if (typeof next !== typeof previous || previous === next)
      return { error: "Refresh the dashboard and try again." };
    const revoke =
      category === "customers" && next
        ? ", revoked AS (DELETE FROM sessions WHERE customer IN (SELECT id FROM changed))"
        : "";
    const saved = await one(
      `WITH changed AS (${updates[category]}) ${revoke}
    INSERT INTO admin_events(actor,category,target,decision)
    SELECT $4,$5,$6,$7 FROM changed RETURNING id`,
      next,
      target,
      previous,
      user.id,
      category,
      String(target),
      decision,
    );
    if (!saved)
      return { error: "This record has changed. Refresh and try again." };
    return { saved: true };
  }
  const { version } = await one(
    "SELECT version::text AS version FROM admin_revision WHERE singleton",
  );
  const revision =
    version + "-" + new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  if (data.revision === revision) return { unchanged: true };
  const [restaurants, customers, campaigns, videos, events] = await Promise.all(
    [
      many(
        `SELECT reference AS id,restaurant,area,contact,phone,email,submitted,approved,menu_file IS NOT NULL AS assisted,info->>'address' AS address,(SELECT count(*)::int FROM meals WHERE meals.ref=reference AND NOT archived) AS meals FROM applications JOIN owners ON ref=reference ORDER BY (approved=0) DESC,submitted DESC`,
      ),
      many(
        `SELECT id,name,email,account_type,role_request,request_state,request_number,suspended,(SELECT count(*)::int FROM entries WHERE customer=u.id) AS submissions,(SELECT count(*)::int FROM likes WHERE customer=u.id) AS likes FROM customers u ORDER BY id DESC`,
      ),
      many(
        `SELECT c.id,(c.artwork IS NOT NULL) has_artwork,(SELECT actor FROM admin_events WHERE category='campaigns' AND decision='create' AND target=c.id::text LIMIT 1) created_by,c.title,c.terms,c.budget,c.spent,c.start,c."end",c.paused,COALESCE(a.restaurant,'FoodCentive') restaurant,COALESCE(a.area,'Social') area,COALESCE(o.approved,1) approved,(SELECT count(*)::int FROM receipts WHERE campaign=c.id AND decision IS DISTINCT FROM 'Rejected') AS receipts,(SELECT count(*)::int FROM entries e JOIN receipts r ON r.code=e.code WHERE r.campaign=c.id) AS submissions FROM campaigns c LEFT JOIN applications a ON a.reference=c.ref LEFT JOIN owners o ON o.ref=c.ref ORDER BY c.id DESC`,
      ),
      many(
        `SELECT e.id,e.email,e.status,e.url,e.published,e.created,r.code,r.purchased,CASE WHEN r.photo IS NOT NULL THEN r.purchased WHEN c.ref IS NULL THEN 'Not required' ELSE r.receipt END receipt,c.start,c."end",c.title,COALESCE(a.restaurant,'FoodCentive') restaurant FROM entries e JOIN receipts r ON e.code=r.code JOIN campaigns c ON r.campaign=c.id LEFT JOIN applications a ON a.reference=c.ref ORDER BY (e.status='Pending') DESC,e.id DESC`,
      ),
      many(
        `SELECT e.id,e.category,e.target,e.decision,e.created,u.name FROM admin_events e JOIN customers u ON u.id=e.actor ORDER BY e.id DESC LIMIT 100`,
      ),
    ],
  );
  return {
    restaurants,
    customers,
    campaigns,
    videos,
    events,
    revision,
    actor: user.id,
    today: new Date(Date.now() + 3600000).toISOString().slice(0, 10),
  };
}
module.exports = { isAdmin, adminApi };
