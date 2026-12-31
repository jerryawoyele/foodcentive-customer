const assert = require("node:assert/strict");
module.exports = async ({ db, call, google, reference, meal }) => {
  const g = (op, data = {}, status = 200) =>
    call("growth", { op, ...data }, "", status);
  await google("creator@example.test");
  const original = await g("mine");
  const code = original.stats.code;
  assert.equal(code.length, 12);
  await g("admin", {}, 403);
  await google("creator+fake@example.test", 200, "customer", code);
  await google("admirer@example.test", 200, "customer", code);
  await google("admirer@example.test", 200, "customer", code);
  const creator = (await call("profile")).user.id;
  await google("admin@gmail.com");
  const cfg = await g("admin");
  assert.equal(cfg.stats.referrals, 1);
  const rules = {
    ...cfg.rules,
    monthlyCap: 600,
    saleCash: 500,
    signupCash: 200,
    weeklyGoal: 1,
  };
  await g("settings", { rules });
  const signup = cfg.queue.find((n) => n.kind === "signup");
  await g("reward", { id: signup.id, state: "approved" });
  await g("reward", { id: signup.id, state: "approved" }, 400);
  await g("prizes");
  const sql = async (q, ...a) => (await db.query(q, a)).rows[0];
  const c = await sql(
    "INSERT INTO campaigns(ref,title,start,\"end\",budget) VALUES($1,'Growth test','2000-01-01','2100-01-01',500) RETURNING id",
    reference,
  );
  await g("rates", { campaign: c.id, sale: 500, video: 0 });
  await sql(
    "INSERT INTO receipts(code,campaign,buyer) VALUES('growth-code',$1,$2)",
    c.id,
    creator,
  );
  const v = await sql(
    "INSERT INTO entries(code,customer,meal) VALUES('growth-code',$1,$2) RETURNING id",
    creator,
    meal,
  );
  await sql("UPDATE entries SET status='Approved' WHERE id=$1", v.id);
  await sql("UPDATE owners SET approved=1 WHERE ref=$1", reference);
  await google("growthbuyer@example.test");
  const buyer = (await call("profile")).user.id;
  await g("view", { entry: v.id });
  await g("view", { entry: v.id });
  const order = await sql(
    "INSERT INTO food_orders(customer,ref,restaurant,items,total,status) VALUES($1,$2,'Kitchen',$3,2000,'Available') RETURNING id",
    buyer,
    reference,
    JSON.stringify([{ id: meal, entry: v.id }]),
  );
  await g("order", { id: order.id, state: "approved" }, 403);
  await google("admin@gmail.com");
  assert.ok((await g("admin")).sales.some((s) => s.id === order.id));
  await g("order", { id: order.id, state: "approved" });
  await g("order", { id: order.id, state: "approved" }, 400);
  const queue = (await g("admin")).queue;
  const sale = queue.find((x) => x.kind === "sale");
  assert.equal(sale.cash, 500);
  await g("settings", { rules: { ...rules, monthlyCap: 100 } });
  await g("reward", { id: sale.id, state: "approved" }, 400);
  await g("settings", { rules });
  await g("reward", { id: sale.id, state: "approved" });
  await g("reward", { id: sale.id, state: "approved" }, 400);
  assert.equal(
    (await sql("SELECT spent FROM campaigns WHERE id=$1", c.id)).spent,
    500,
  );
  for (const kind of ["firstVideo", "firstOrder"])
    await g("reward", {
      id: queue.find((x) => x.kind === kind).id,
      state: "approved",
    });
  await google("admirer@example.test");
  assert.equal(Number((await call("wallet")).balance), 50000);
  const mine = await g("mine");
  assert.equal(mine.stats.orders, 1);
  assert.equal(mine.stats.views, 1);
  assert.equal(mine.stats.points, 175);
  await google("creator@example.test");
  assert.equal((await g("mine")).stats.points, 310);
  for (const period of ["week", "month", "all"])
    assert.ok((await g("board", { period })).results.some((x) => x.mine));
  console.log("Creator rewards and referral checks passed");
};
