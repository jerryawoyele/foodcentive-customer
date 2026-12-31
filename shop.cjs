const samples = require("./sample-meals.json");
const { db, many, one } = require("./database.cjs");
const bad = (error) => ({ error });
const str = (v, max) =>
  typeof v === "string" && v.trim().length <= max ? v.trim() : "";
const valid = (n, max = 1000000) =>
  Number.isSafeInteger(n) && n > 0 && n <= max;
const columns =
  "m.id,m.ref,m.name,m.category,m.description,m.price,m.extras,m.available,m.revision,m.featured,m.archived,(m.photo IS NOT NULL) AS has_photo,a.restaurant,a.area";
const menu =
  " FROM meals m JOIN owners o ON o.ref=m.ref JOIN applications a ON a.reference=m.ref ";
const base = "SELECT " + columns + menu;
const sampleFee = 1500;
const orderFields =
  "id,ref,restaurant,items,total,status,created,notes,delivery_fee";
// Serialize a customer's cart changes and snapshot prices with the order in one transaction.
async function transaction(work) {
  if (db.transaction) return db.transaction(work);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
module.exports = async function shop(d, user, business) {
  const { op, id, ref } = d;
  if (["onboard", "storefront", "settings", "updateStore"].includes(op))
    return require("./merchant.cjs").workspace(
      d,
      business ? user : null,
      transaction,
    );
  if (op === "menu")
    return {
      meals: await many(
        "SELECT " +
          columns +
          ", ratings.stars, ratings.votes" +
          menu +
          " LEFT JOIN (SELECT r.ref, round(avg(stars),1)::float AS stars,count(*)::int AS votes FROM restaurant_ratings r JOIN customers u ON u.id=r.buyer WHERE NOT u.suspended GROUP BY r.ref) ratings ON ratings.ref=m.ref WHERE o.approved=1 AND m.available AND NOT m.archived ORDER BY m.featured DESC,m.category,m.name",
      ),
    };
  if (!user) return bad("Sign in to continue.");
  const uid = user.id;
  if (op === "overview" && business)
    return (
      (await one(
        "SELECT (SELECT count(*)::int FROM meals WHERE ref=o.ref AND NOT archived) meals,(SELECT count(*)::int FROM meals WHERE ref=o.ref AND NOT archived AND available) available,(SELECT count(*)::int FROM food_orders WHERE ref=o.ref) requests,(SELECT count(*)::int FROM entries e JOIN meals m ON m.id=e.meal WHERE m.ref=o.ref AND NOT m.archived AND e.status='Approved') linked FROM owners o WHERE o.manager=$1 AND o.ref=$2",
        uid,
        ref,
      )) || bad("Select your restaurant.")
    );
  if (op === "rate") {
    if (!valid(d.stars, 5) || !str(ref, 100))
      return bad("Select one to five stars.");
    return (
      (await one(
        `INSERT INTO restaurant_ratings(ref,buyer,stars)
      SELECT o.ref,$2,$3 FROM owners o WHERE o.ref=$1 AND o.approved=1 AND o.manager IS DISTINCT FROM $2
      AND EXISTS(SELECT 1 FROM receipts WHERE owner_ref=o.ref AND buyer=$2 AND decision='Approved' AND photo IS NOT NULL)
      ON CONFLICT(ref,buyer) DO UPDATE SET stars=EXCLUDED.stars RETURNING stars`,
        ref,
        uid,
        d.stars,
      )) ||
      bad("Only diners with an approved receipt can rate this restaurant.")
    );
  }
  if (
    ["availability", "mealPhoto", "manage", "save", "link", "respond"].includes(
      op,
    )
  ) {
    if (
      !business ||
      !str(ref, 100) ||
      !(await one(
        "SELECT ref FROM owners WHERE manager=$1 AND ref=$2 AND (approved=1 OR (approved=0 AND $3))",
        uid,
        ref,
        op === "availability" ||
          op === "mealPhoto" ||
          op === "manage" ||
          op === "save",
      ))
    )
      return bad("Choose an approved restaurant you manage.");
    if (op === "availability") {
      const ids = d.ids;
      if (
        typeof d.available !== "boolean" ||
        !Array.isArray(ids) ||
        !ids.length ||
        ids.length > 100 ||
        ids.some((n) => !valid(n, 2147483647))
      )
        return bad("Select up to 100 meals.");
      const changed = await many(
        "UPDATE meals SET available=$1,revision=revision+1 WHERE ref=$2 AND id=ANY($3::int[]) AND NOT archived AND available<>$1 RETURNING id",
        d.available,
        ref,
        ids,
      );
      return { count: changed.length };
    }
    if (op === "mealPhoto")
      return (
        (await one(
          "SELECT photo FROM meals WHERE ref=$1 AND id=$2",
          ref,
          id,
        )) || bad("No meal.")
      );
    if (op === "manage")
      return {
        meals: await many(
          base + " WHERE m.ref=$1 ORDER BY m.featured DESC,m.id DESC",
          ref,
        ),
        videos: await many(
          "SELECT e.id,e.url,c.title,e.meal FROM entries e JOIN receipts r ON e.code=r.code JOIN campaigns c ON c.id=r.campaign WHERE c.ref=$1 AND e.status='Approved' ORDER BY e.id DESC",
          ref,
        ),
        orders: d.menuOnly
          ? []
          : await many(
              "SELECT " +
                orderFields +
                " FROM food_orders WHERE ref=$1 ORDER BY id DESC",
              ref,
            ),
      };
    if (op === "save")
      return require("./merchant.cjs").workspace(d, user, transaction);
    if (op === "link")
      return (
        (valid(id, 2147483647) &&
          (d.meal === null || valid(d.meal, 2147483647)) &&
          (await one(
            "UPDATE entries e SET meal=$1 FROM receipts r JOIN campaigns c ON c.id=r.campaign WHERE e.id=$2 AND e.code=r.code AND c.ref=$3 AND e.status='Approved' AND ($1::int IS NULL OR EXISTS (SELECT 1 FROM meals WHERE id=$1 AND ref=$3)) RETURNING e.id",
            d.meal,
            id,
            ref,
          ))) ||
        bad("Choose a video and meal from this restaurant.")
      );
    if (!["Available", "Declined"].includes(d.status) || !valid(id, 2147483647))
      return bad("Invalid response.");
    return (
      (await one(
        "UPDATE food_orders SET status=$1 WHERE id=$2 AND ref=$3 AND status='Requested' RETURNING id",
        d.status,
        id,
        ref,
      )) || bad("Order already updated.")
    );
  }
  if (op === "history")
    return {
      orders: await many(
        "SELECT " +
          orderFields +
          " FROM food_orders WHERE customer=$1 UNION ALL SELECT -id,ref,restaurant,items,total,'Sample checkout',created,notes,delivery_fee FROM sample_orders WHERE customer=$1 ORDER BY created DESC",
        uid,
      ),
    };
  if (op === "cancel")
    return (
      (valid(id, 2147483647) &&
        (await one(
          "UPDATE food_orders SET status='Cancelled' WHERE id=$1 AND customer=$2 AND status IN ('Requested','Available') RETURNING id",
          id,
          uid,
        ))) ||
      bad("Order cannot be cancelled.")
    );
  if (!["cart", "import", "add", "quantity", "checkout"].includes(op))
    return bad("Invalid shopping action.");
  return transaction(async (tx) => {
    const query = async (sql, ...args) => (await tx.query(sql, args)).rows;
    const [customer] = await query(
      "SELECT bag,bag_version FROM customers WHERE id=$1 AND NOT suspended FOR UPDATE",
      uid,
    );
    if (!customer) return bad("Account unavailable.");
    const { bag, bag_version: version } = customer;
    if (op === "cart") return { bag, version, deliveryFee: sampleFee };
    if (op === "add" || op === "import") {
      const lines = op === "import" ? d.lines : [d];
      if (!Array.isArray(lines) || !lines.length || lines.length > 20)
        return bad("Check your guest bag.");
      if (
        op === "import" &&
        (version !== d.version || (bag.length && d.replace !== true))
      )
        return bad("Review your saved bag first.");
      if (op === "import") bag.length = 0;
      for (const d of lines) {
        if (!d || !Number.isInteger(d.id)) return bad("Invalid meal.");
        const { id } = d;
        const sample = samples.find((m) => m.id === id);
        if (
          (!sample && !valid(id, 2147483647)) ||
          !valid(d.qty, 20) ||
          !Array.isArray(d.extras) ||
          d.extras.length > 8
        )
          return bad("Check your quantity and extras.");
        const [meal] = sample
          ? [sample]
          : await query(
              base +
                " WHERE m.id=$1 AND m.available AND NOT m.archived AND o.approved=1 FOR SHARE OF m,o",
              id,
            );
        if (!meal || meal.revision !== d.revision)
          return bad("Meal changed or unavailable. Refresh the menu.");
        if (bag.length && bag[0].ref !== meal.ref)
          return bad(
            "Your bag contains another restaurant’s food. Finish or clear it first.",
          );
        const extras = meal.extras.filter((_, i) => d.extras.includes(i));
        if (
          extras.filter((x) => x.size).length > 1 ||
          extras.length !== d.extras.length
        )
          return bad("Invalid extras.");
        const unit = meal.price + extras.reduce((n, x) => n + x.price, 0);
        const entry = valid(d.entry, 2147483647) && !sample ? d.entry : null;
        const line = bag.find(
          (x) =>
            x.id === id &&
            (x.entry ?? null) === entry &&
            x.revision === meal.revision &&
            JSON.stringify(x.extras) === JSON.stringify(extras),
        );
        if (line) line.qty += d.qty;
        else
          bag.push({
            id,
            entry,
            revision: meal.revision,
            ref: meal.ref,
            restaurant: meal.restaurant,
            name: meal.name,
            unit,
            extras,
            qty: d.qty,
          });
        if (bag.length > 20 || line?.qty > 20)
          return bad("Maximum 20 lines and 20 portions per line.");
      }
    } else {
      if (version !== d.version)
        return bad("Your bag changed. Refresh to see the latest items.");
      if (op === "quantity") {
        if (
          !Number.isInteger(d.index) ||
          !bag[d.index] ||
          !(d.qty === 0 || valid(d.qty, 20))
        )
          return bad("Invalid quantity.");
        if (d.qty) bag[d.index].qty = d.qty;
        else bag.splice(d.index, 1);
      } else {
        if (!bag.length) return bad("Your bag is empty.");
        const address = str(d.address, 300),
          phone = str(d.phone, 24).replace(/[ ()-]/g, "");
        if (address.length < 6)
          return bad("Enter a complete street address and area.");
        if (!/^(?:0|[+]?234)[789]\d{9}$/.test(phone))
          return bad("Enter a Nigerian mobile number starting with 0 or +234.");
        if (d.deliveryFee !== sampleFee)
          return bad(
            "Delivery estimate changed. Reload checkout to review your total.",
          );
        const test = bag[0].id < 0;
        const meals = test
          ? samples
          : await query(
              "SELECT m.id,m.revision FROM meals m JOIN owners o ON o.ref=m.ref WHERE m.id=ANY($1::int[]) AND m.available AND NOT m.archived AND o.approved=1 FOR SHARE OF m,o",
              bag.map((x) => x.id),
            );
        if (
          bag.some(
            (x) =>
              !meals.some(
                (m) =>
                  m.id === x.id &&
                  m.revision === x.revision &&
                  (!test || m.ref === bag[0].ref),
              ),
          )
        )
          return bad(
            "A meal changed or sold out. Remove it and choose again from the menu.",
          );
        const total = sampleFee + bag.reduce((n, x) => n + x.qty * x.unit, 0);
        if (d.payWallet) {
          if (!test)
            return bad("Only sample orders accept test wallet credit.");
          // Customer row locked above serializes all wallet spending.
          const [wallet] = await query(
            "SELECT COALESCE(sum(amount),0)::text AS balance FROM wallet_entries WHERE customer=$1",
            uid,
          );
          if (BigInt(wallet.balance) < BigInt(total) * 100n)
            return bad("Insufficient test wallet balance.");
        }
        const [order] = await query(
          test
            ? "INSERT INTO sample_orders(customer,ref,restaurant,items,total,notes,delivery_fee) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING -id AS id"
            : "INSERT INTO food_orders(customer,ref,restaurant,items,total,notes,delivery_fee,delivery_address,delivery_phone) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
          uid,
          bag[0].ref,
          bag[0].restaurant,
          JSON.stringify(bag),
          total,
          str(d.notes, 250),
          sampleFee,
          ...(test ? [] : [address, phone]),
        );
        if (d.payWallet)
          await query(
            "INSERT INTO wallet_entries(customer,reference,amount,kind) VALUES($1,$2,$3,'sample')",
            uid,
            "sample-" + Math.abs(order.id),
            -total * 100,
          );
        await query(
          "UPDATE customers SET bag='[]',bag_version=bag_version+1 WHERE id=$1",
          uid,
        );
        return {
          id: order.id,
          total,
          walletPaid: !!d.payWallet,
          bag: [],
          version: version + 1,
        };
      }
    }
    await query(
      "UPDATE customers SET bag=$1,bag_version=bag_version+1 WHERE id=$2",
      JSON.stringify(bag),
      uid,
    );
    return { bag, version: version + 1, deliveryFee: sampleFee };
  });
};
