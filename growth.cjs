const { one, many, run } = require("./database.cjs");
const { isAdmin } = require("./admin.cjs");
const bad = (error) => ({ error });
const start =
  "date_trunc('month',now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos'";
const week =
  "date_trunc('week',now() AT TIME ZONE 'Africa/Lagos') AT TIME ZONE 'Africa/Lagos'";
const alias = "coalesce(nullif(u.handle,''),'Creator '||u.id)";
const ranking = (period) => `WITH totals AS (
 SELECT u.id,${alias} AS name,sum(g.points)::int points,min(g.created) joined
 FROM creator_events g JOIN customers u ON g.creator=u.id
 WHERE g.state='approved' AND NOT u.suspended AND g.points>0 AND ${period}
 GROUP BY u.id), ranked AS (SELECT *,row_number() OVER(ORDER BY points DESC,joined,id)::int AS rank FROM totals)`;
const summary = "SELECT rules FROM creator_config WHERE id=1";
const config = async () => (await one(summary)).rules;
module.exports = async function growth(d, me, res) {
  const id = me?.id || 0;
  if (d.op === "board") {
    const period =
      d.period === "week"
        ? "g.created>=" + week
        : d.period === "month"
          ? "g.created>=" + start
          : "true";
    const results = await many(
      ranking(period) +
        " SELECT name,points,rank,id=$1 AS mine FROM ranked WHERE rank<=50 OR id=$1 ORDER BY rank",
      id,
    );
    return { results };
  }
  if (!me) {
    res.statusCode = 401;
    return bad("Sign in to continue.");
  }
  if (d.op === "view") {
    if (!Number.isInteger(d.entry)) return bad("Invalid review.");
    await run(
      "INSERT INTO creator_views(entry,viewer) SELECT id,$1 FROM entries WHERE id=$2 AND status='Approved' AND customer<>$1 ON CONFLICT DO NOTHING",
      id,
      d.entry,
    );
    return { ok: true };
  }
  if (d.op === "mine") {
    const stats = await one(
      ranking("true") +
        ` SELECT invite_code code,(SELECT rank FROM ranked WHERE id=$1) rank,
 (SELECT coalesce(sum(points),0)::int FROM creator_events WHERE creator=$1 AND state='approved') points,
 (SELECT coalesce(sum(cash),0)::int FROM creator_events WHERE creator=$1 AND state='approved') earned,
 (SELECT coalesce(sum(cash),0)::int FROM creator_events WHERE creator=$1 AND state='pending') pending,
 (SELECT count(*)::int FROM entries WHERE customer=$1 AND status='Approved') videos,
 (SELECT count(*)::int FROM creator_views v JOIN entries e ON e.id=v.entry WHERE e.customer=$1) views,
 (SELECT count(*)::int FROM creator_sales WHERE creator=$1 AND state='approved') orders,
 (SELECT count(*)::int FROM customers WHERE invited_by=$1) referrals,
 (SELECT count(*)::int FROM creator_events WHERE creator=$1 AND kind='signup' AND state='approved') verified,
 (SELECT count(*)::int FROM creator_events WHERE creator=$1 AND kind='video' AND state<>'rejected' AND created>=${week}) progress
 FROM customers WHERE id=$1`,
      id,
    );
    const activity = await many(
      "SELECT g.kind,g.state,g.cash,g.points,g.created,c.title FROM creator_events g LEFT JOIN campaigns c ON c.id=g.campaign WHERE creator=$1 ORDER BY g.id DESC LIMIT 40",
      id,
    );
    const invites = await many(
      `SELECT ${alias} AS name,g.state,(SELECT count(*)::int FROM entries WHERE customer=u.id AND status='Approved') videos FROM customers u JOIN creator_events g ON g.referred=u.id AND g.kind='signup' WHERE u.invited_by=$1 ORDER BY u.id DESC LIMIT 40`,
      id,
    );
    const videos = await many(
      "SELECT e.id,e.status,c.title,c.id campaign,(SELECT count(*)::int FROM creator_views WHERE entry=e.id) views,(SELECT count(*)::int FROM creator_sales WHERE entry=e.id AND state='approved') orders,(SELECT coalesce(sum(cash),0)::int FROM creator_events WHERE creator=$1 AND entry=e.id AND state='approved') earned FROM entries e JOIN receipts r ON r.code=e.code JOIN campaigns c ON c.id=r.campaign WHERE e.customer=$1 ORDER BY e.id DESC",
      id,
    );
    return { stats, activity, invites, videos, rules: await config() };
  }
  if (!isAdmin(me)) {
    res.statusCode = 403;
    return bad("Administrator access required.");
  }
  if (d.op === "settings") {
    const rules = await config();
    for (const key of Object.keys(rules)) {
      const v = d.rules?.[key];
      if (
        !Number.isInteger(v) ||
        v < (/Badge|Goal/.test(key) ? 1 : 0) ||
        v > (key === "monthlyCap" ? 999999999 : 1000000)
      )
        return bad("Check " + key + " and try again.");
      rules[key] = v;
    }
    await one(
      "WITH changed AS (UPDATE creator_config SET rules=$1::jsonb WHERE id=1 RETURNING id) INSERT INTO admin_events(actor,category,target,decision) SELECT $2,'growth','rules',$1::text FROM changed RETURNING id",
      JSON.stringify(rules),
      id,
    );
    return { ok: true };
  }
  if (d.op === "rates") {
    if (
      ![d.sale, d.video].every(
        (v) => Number.isInteger(v) && v >= 0 && v <= 1000000,
      )
    )
      return bad("Use whole naira up to 1,000,000.");
    return (
      (await one(
        "INSERT INTO creator_rates(campaign,video,sale) SELECT id,$2,$3 FROM campaigns WHERE id=$1 ON CONFLICT(campaign) DO UPDATE SET video=$2,sale=$3 RETURNING campaign",
        d.campaign,
        d.video,
        d.sale,
      )) || bad("Campaign missing.")
    );
  }
  if (d.op === "admin") {
    const stats =
      await one(`SELECT count(*)::int referrals,(SELECT count(*)::int FROM (SELECT e.customer FROM entries e JOIN customers p ON p.id=e.customer WHERE e.status='Approved' AND p.invited_by IS NOT NULL GROUP BY e.customer HAVING count(*)>=2) returning_creators) repeat,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM entries e WHERE e.customer=u.id AND e.status='Approved'))::int active,
 (SELECT coalesce(sum(cash),0)::int FROM creator_events WHERE state='approved' AND decided>=${start}) spent FROM customers u WHERE invited_by IS NOT NULL`);
    const queue =
      await many(`SELECT g.id,g.kind,g.points,g.cash,g.source,u.email,c.title,f.email friend, f.suspended blocked, u.suspended,
 (SELECT count(*)::int FROM customers WHERE invited_by=u.id) referrals FROM creator_events g JOIN customers u ON u.id=g.creator LEFT JOIN customers f ON f.id=g.referred LEFT JOIN campaigns c ON c.id=g.campaign WHERE g.state='pending' ORDER BY g.id`);
    const sales = await many(
      "SELECT s.order_id id,u.email,o.restaurant,o.total,o.status,c.title FROM creator_sales s JOIN customers u ON u.id=s.creator JOIN food_orders o ON o.id=s.order_id JOIN campaigns c ON c.id=s.campaign WHERE s.state='pending' AND o.status='Available' ORDER BY o.id",
    );
    const rates = await many(
      "SELECT c.id,c.title,r.video,r.sale FROM campaigns c LEFT JOIN creator_rates r ON r.campaign=c.id ORDER BY c.id DESC",
    );
    const recent = await many(
      "SELECT g.kind,g.state,g.cash,g.points,g.created,u.email FROM creator_events g JOIN customers u ON u.id=g.creator WHERE g.actor IS NOT NULL ORDER BY g.decided DESC LIMIT 20",
    );
    return { stats, queue, sales, rates, recent, rules: await config() };
  }
  if (d.op === "prizes") {
    return await one(
      ranking(
        "g.created>=(" +
          start +
          " - interval '1 month') AND g.created<" +
          start,
      ) +
        `, winners AS (
 INSERT INTO creator_events(creator,kind,source,points,cash,state)
 SELECT r.id,'prize',to_char((now() AT TIME ZONE 'Africa/Lagos')-interval '1 month','YYYY-MM'),0,
 (rules->>(CASE r.rank WHEN 1 THEN 'firstPrize' WHEN 2 THEN 'secondPrize' ELSE 'thirdPrize' END))::int,'pending'
 FROM ranked r CROSS JOIN creator_config WHERE r.rank<=3 AND (rules->>(CASE r.rank WHEN 1 THEN 'firstPrize' WHEN 2 THEN 'secondPrize' ELSE 'thirdPrize' END))::int>0
 ON CONFLICT DO NOTHING RETURNING id) SELECT count(*)::int count FROM winners`,
    );
  }
  if (
    !Number.isSafeInteger(d.id) ||
    !["approved", "rejected"].includes(d.state)
  )
    return bad("Invalid decision.");
  if (d.op === "order") {
    return (
      (await one(
        `WITH done AS (UPDATE food_orders o SET status=CASE WHEN $2='approved' THEN 'Completed' ELSE status END
 WHERE o.id=$1 AND o.status='Available' AND o.customer<>$3 AND EXISTS(SELECT 1 FROM creator_sales s JOIN entries e ON e.id=s.entry JOIN customers u ON u.id=s.creator WHERE s.order_id=o.id AND s.creator<>$3 AND s.state='pending' AND ($2='rejected' OR (e.status='Approved' AND NOT u.suspended))) RETURNING id),
 marked AS (UPDATE creator_sales SET state=$2,actor=$3,decided=now() WHERE order_id IN(SELECT id FROM done) AND state='pending' RETURNING *)
 SELECT order_id,CASE WHEN state='approved' THEN growth_event(creator,'sale',order_id::text,NULL,campaign,entry) END,CASE WHEN state='approved' THEN growth_event((SELECT invited_by FROM customers WHERE id=creator),'firstOrder',creator::text,creator,NULL,entry) END FROM marked`,
        d.id,
        d.state,
        id,
      )) || bad("Order unavailable or already handled.")
    );
  }
  if (d.op === "reward") {
    try {
      return (
        (await one(
          `UPDATE creator_events g SET state=$2,actor=$3,decided=now() WHERE g.id=$1 AND g.state='pending' AND ($2='rejected' OR
 (g.creator<>$3 AND NOT EXISTS(SELECT 1 FROM customers WHERE id IN(g.creator,g.referred) AND suspended)
 AND (g.entry IS NULL OR EXISTS(SELECT 1 FROM entries WHERE id=g.entry AND status='Approved'))
 AND (g.referred IS NULL OR g.kind='signup' OR EXISTS(SELECT 1 FROM creator_events WHERE referred=g.referred AND kind='signup' AND state='approved')))) RETURNING g.id`,
          d.id,
          d.state,
          id,
        )) ||
        bad(
          "Check the referral, creator and review status. You cannot approve your own rewards.",
        )
      );
    } catch (e) {
      if (e.code === "FC001" || e.code === "FC002")
        return bad(
          e.code === "FC001"
            ? "Monthly reward cap exceeded."
            : "Campaign budget too low.",
        );
      throw e;
    }
  }
  return bad("Unknown creator action.");
};
