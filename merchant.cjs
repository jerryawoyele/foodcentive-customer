const { one } = require("./database.cjs");
const { randomUUID } = require("node:crypto");
const str = (v, n) =>
  typeof v === "string" && v.trim().length <= n ? v.trim() : "";
const phone = (v) =>
  str(v, 24)
    .replace(/[ ()-]/g, "")
    .replace(/^0/, "+234");
const validPhone = (v) => /^\+234[789]\d{9}$/.test(v);
function photo(v) {
  if (!v) return null;
  if (
    typeof v !== "string" ||
    v.length > 260000 ||
    !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]{100,}={0,2}$/.test(v)
  )
    throw Error("Choose a smaller JPEG image.");
  return v;
}
function profile(d) {
  const { hours, prep } = d;
  const p = {
    restaurant: str(d.restaurant, 100),
    area: str(d.area, 80),
    contact: str(d.contact, 80),
    phone: phone(d.phone),
  };
  const info = {
    kind: str(d.kind, 40),
    about: str(d.about, 350),
    address: str(d.address, 200),
    instructions: str(d.instructions, 240),
    whatsapp: phone(d.whatsapp),
    cuisines: Array.isArray(d.cuisines)
      ? d.cuisines
          .slice(0, 12)
          .map((x) => str(x, 40))
          .filter(Boolean)
      : [],
    prep,
    hours,
    logo: photo(d.logo),
    cover: photo(d.cover),
  };
  if (
    !p.restaurant ||
    !p.area ||
    !p.contact ||
    !info.kind ||
    !info.address ||
    !info.cuisines.length
  )
    throw Error("Complete the restaurant and location details.");
  if (!validPhone(p.phone) || (info.whatsapp && !validPhone(info.whatsapp)))
    throw Error("Use Nigerian mobile numbers, e.g. 0801 234 5678.");
  if (
    !Number.isInteger(prep) ||
    prep < 1 ||
    prep > 240 ||
    !Array.isArray(hours) ||
    hours.length !== 7 ||
    !hours.some(Boolean) ||
    hours.some(
      (v) =>
        v !== "" &&
        (!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(v) ||
          v.slice(0, 5) === v.slice(6)),
    )
  )
    throw Error("Check your preparation time and opening hours.");
  return { ...p, info };
}
function meal(d) {
  if (
    !d ||
    !str(d.name, 80) ||
    !str(d.category, 48) ||
    !Number.isInteger(d.price) ||
    d.price < 1 ||
    d.price > 1000000 ||
    typeof d.available !== "boolean" ||
    !Array.isArray(d.extras) ||
    d.extras.length > 8 ||
    d.extras.some(
      (x) =>
        !str(x?.name, 40) ||
        !Number.isInteger(x.price) ||
        x.price < 1 ||
        x.price > 1000000,
    ) ||
    new Set(d.extras.map((x) => x.name.trim().toLowerCase())).size !==
      d.extras.length
  )
    throw Error(
      "Check each meal name, category and whole naira price. Give each option a unique name.",
    );
  return [
    d.name.trim(),
    d.category.trim(),
    str(d.description, 350),
    d.price,
    JSON.stringify(
      d.extras.map((x) => ({
        name: x.name.trim(),
        price: x.price,
        ...(x.size === true ? { size: true } : {}),
      })),
    ),
    d.available,
    photo(d.photo),
    d.archived === true,
    d.featured === true,
  ];
}
const insert =
  "INSERT INTO meals(ref,name,category,description,price,extras,available,photo,archived,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id";
async function workspace(d, user, transaction) {
  const { op, ref } = d;
  if (op === "storefront")
    return (
      (await one(
        "SELECT a.info - 'instructions' - 'whatsapp' AS info FROM applications a JOIN owners o ON o.ref=a.reference WHERE o.approved=1 AND o.ref=$1",
        ref,
      )) || {}
    );
  if (!user) return { error: "Sign in with a restaurant account." };
  if (op === "settings")
    return (
      (await one(
        "SELECT a.restaurant,a.area,a.contact,a.phone,a.info,a.version,o.approved,o.ref FROM applications a JOIN owners o ON a.reference=o.ref WHERE o.manager=$1 AND o.ref=$2",
        user.id,
        ref,
      )) || { error: "Select your restaurant." }
    );
  let p, items;
  try {
    if (op === "save") {
      const values = meal(d);
      if (d.id === undefined) return one(insert, ref, ...values);
      return (
        (await one(
          "UPDATE meals SET name=$2, category=$3, description=$4, price=$5, extras=$6, available=$7, photo=CASE WHEN $13 THEN photo ELSE $8 END, archived=$9,featured=$10, revision=revision+1 WHERE ref=$1 AND id=$11 AND revision=$12 RETURNING id",
          ref,
          ...values,
          d.id,
          d.revision,
          d.photo === undefined,
        )) || { error: "Menu changed. Refresh and try again." }
      );
    }
    p = profile(d);
    if (op === "onboard") {
      if (!Array.isArray(d.meals) || d.meals.length > 30)
        throw Error("Start with up to 30 meals.");
      items = d.meals.map(meal);
      if (
        d.menuFile &&
        (typeof d.menuFile !== "string" ||
          d.menuFile.length > 2100000 ||
          !/^data:(application\/pdf;base64,JVBERi0|image\/jpeg;base64,\/9j\/|image\/png;base64,iVBORw0KGgo)[a-zA-Z0-9+/]+={0,2}$/.test(
            d.menuFile,
          ))
      )
        throw Error("Choose a menu PDF, PNG or JPEG under 1.5 MB.");
    }
  } catch (e) {
    return { error: e.message };
  }
  const args = [
    p.restaurant,
    p.area,
    p.contact,
    p.phone,
    JSON.stringify(p.info),
  ];
  try {
    if (op === "updateStore")
      return (
        (await one(
          "UPDATE applications a SET restaurant=$1, area=$2,contact=$3,phone=$4,info=$5,version=version+1 FROM owners o WHERE o.manager=$6 AND o.ref=$7 AND a.reference=o.ref AND a.version=$8 RETURNING a.reference",
          ...args,
          user.id,
          ref,
          d.version,
        )) || {
          error: "This profile changed. Refresh and review before saving.",
        }
      );
    const key = "FC-" + randomUUID().slice(0, 13).toUpperCase();
    return await transaction(async (client) => {
      await client.query(
        "INSERT INTO applications(restaurant,area,contact,phone,info,email,reference,menu_file) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [...args, user.email, key, d.menuFile || null],
      );
      await client.query("INSERT INTO owners(ref,manager) VALUES($1,$2)", [
        key,
        user.id,
      ]);
      for (const row of items) await client.query(insert, [key, ...row]);
      return { reference: key };
    });
  } catch (e) {
    if (e.code === "23505")
      return { error: "This location is already registered." };
    throw e;
  }
}
async function servePhoto(req, res) {
  const id = new URL(req.url, "https://localhost").searchParams.get("id");
  const row =
    /^[1-9]\d{0,8}$/.test(id || "") &&
    (await one(
      "SELECT m.photo FROM meals m JOIN owners o ON m.ref=o.ref WHERE m.id=$1 AND o.approved=1 AND m.available AND NOT m.archived",
      id,
    ));
  if (!row?.photo) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public,max-age=300");
  res.end(Buffer.from(row.photo.split(",")[1], "base64"));
}
module.exports = { workspace, servePhoto };
