import EmailSignIn from "./EmailSignIn";
import GoogleSignIn from "./GoogleSignIn";
import { useContext, useState, useEffect } from "react";
import { Customer, type User } from "./Customer";
import { api, Form, PageSkeleton, Icon } from "./ui";
import { shop, type Management } from "./Shop";
import {
  Editor,
  blank,
  Upload,
  naira,
  useDraft,
  type Dish,
} from "./MenuManager";
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const steps = ["Restaurant", "Location", "Hours", "Menu", "Review"];
const types = [
  "Restaurant",
  "Cloud kitchen",
  "Café",
  "Bakery",
  "Lounge",
  "Catering",
];
const cuisines = [
  "Nigerian",
  "Rice",
  "Grills",
  "Swallow",
  "Seafood",
  "Continental",
  "Pastries",
  "Drinks",
  "Chinese",
  "Fast food",
];

type Store = {
  restaurant: string;
  area: string;
  ref: string;
  approved: number;
};
function initial(user: User) {
  return {
    restaurant: "",
    contact: user.name || "",
    phone: "",
    whatsapp: "",
    about: "",
    area: "",
    address: "",
    instructions: "",
    kind: "",
    cuisines: [] as string[],
    prep: 20,
    hours: days.map(() => "09:00-21:00"),
    logo: "",
    cover: "",
    meals: [] as Dish[],
    menuFile: "",
    step: 0,
    version: 0,
    ref: "",
    approved: 0,
  };
}
type Draft = ReturnType<typeof initial>;
function savedSetup(id: User["id"]): Draft | null {
  try {
    return JSON.parse(localStorage.getItem("setup:" + id + ":new:0") || "null");
  } catch {
    return null;
  }
}
function Preview({ p }: { p: Draft }) {
  return (
    <section className="mc-preview">
      <div
        className="mc-cover"
        style={p.cover ? { backgroundImage: "url(" + p.cover + ")" } : {}}
      >
        {p.logo ? <img alt="" src={p.logo} /> : <Icon name="Register" />}
      </div>
      <div className="mc-stack">
        <small>
          {p.kind || "Restaurant"} · {p.area || "Lagos"}
        </small>
        <h2>{p.restaurant || "Your restaurant"}</h2>
        {p.about && <span>{p.about}</span>}
        <small>{p.cuisines.join(" · ")}</small>
        <b>{p.prep} min prep</b>
        {p.address && <span>{p.address}</span>}
        {p.hours && (
          <details>
            <summary className="hours-toggle">
              Opening hours <Icon name="Down" />
            </summary>
            {days.map((day, i) => (
              <div key={day} className="mc-row">
                {day}
                <span>{p.hours[i] || "Closed"}</span>
              </div>
            ))}
          </details>
        )}
        {p.meals
          .filter((m) => m.available && !m.archived)
          .map((m, i) => (
            <div className="mc-row mc-dish" key={i}>
              {m.photo ? (
                <img src={m.photo} alt="" />
              ) : m.has_photo && p.approved === 1 ? (
                <img
                  src={"/api/meal-photo?id=" + m.id + "&v=" + m.revision}
                  alt=""
                />
              ) : null}
              <span>{m.name}</span>
              <b>{naira(m.price)}</b>
            </div>
          ))}
      </div>
    </section>
  );
}
function Setup({
  user,
  base,
  exit,
}: {
  user: User;
  base: Draft;
  exit: () => void;
}) {
  const key =
    "setup:" + user.id + ":" + (base.ref || "new") + ":" + base.version;
  const { value: p, update, warning, clear } = useDraft(key, base);
  const [index, edit] = useState<number>(),
    [error, fail] = useState(""),
    [busy, set] = useState(false);
  const patch = (v: Partial<Draft>) => update({ ...p, ...v });
  const step = p.step;
  const editing = !!base.ref;
  const available = editing ? [0, 1, 2, 4] : [0, 1, 2, 3, 4];
  const issues = [
    !p.restaurant.trim() || !p.kind || !p.cuisines.length
      ? "Enter a name and choose a business type and cuisine."
      : "",
    !p.address.trim() ||
    !p.area.trim() ||
    !p.contact.trim() ||
    ![p.phone, ...(p.whatsapp ? [p.whatsapp] : [])].every((x) =>
      /^(0|\+234)[789]\d{9}$/.test(x.replace(/[ ()-]/g, "")),
    )
      ? "Enter your address, contact person and valid Nigerian mobile numbers."
      : "",
    !p.hours.some(Boolean) ||
    p.hours.some(
      (h) =>
        h && (!/^\d\d:\d\d-\d\d:\d\d$/.test(h) || h.slice(0, 5) === h.slice(6)),
    )
      ? "Select opening days and check each time."
      : "",
    "",
    "",
  ];
  function go(step: number) {
    patch({ step });
    fail("");
    window.scrollTo(0, 0);
  }
  async function next() {
    const bad =
      step === 4 ? issues.findIndex(Boolean) : issues[step] ? step : -1;
    if (bad !== -1) {
      go(bad);
      fail(issues[bad]);
      return;
    }
    if (step !== 4) {
      go(available[available.indexOf(step) + 1]);
      return;
    }
    set(true);
    try {
      const data = { ...p, meals: editing ? [] : p.meals, info: undefined };
      if (JSON.stringify(data).length > 2850000)
        throw Error(
          "Save fewer photos for now and add the rest from Menu after setup.",
        );
      const r = await shop<{ reference: string }>(
        editing ? "updateStore" : "onboard",
        data,
      );
      clear();
      location.assign("/dashboard?store=" + r.reference);
    } catch (e) {
      fail(String(e));
      set(false);
    }
  }
  function field(
    k:
      | "restaurant"
      | "contact"
      | "phone"
      | "whatsapp"
      | "area"
      | "address"
      | "instructions"
      | "about",
    label: string,
    example: string,
    max = 80,
  ) {
    return (
      <label>
        {label}
        <input
          type={k === "phone" || k === "whatsapp" ? "tel" : "text"}
          list={k === "area" ? "areas" : undefined}
          maxLength={max}
          placeholder={example}
          value={p[k]}
          onChange={(e) => patch({ [k]: e.target.value })}
        />
      </label>
    );
  }
  function schedule(i: number, h: string) {
    patch({ hours: p.hours.map((old, j) => (j === i ? h : old)) });
  }
  return (
    <div className="merchant mc-stack">
      <div className="mc-row setup-nav">
        <button
          disabled={busy}
          className="mc-text"
          onClick={() => {
            if (update(p)) exit();
          }}
        >
          <Icon name="Back" /> Save & exit
        </button>
        <small>{warning || "Drafts stay on this device"}</small>
      </div>
      <div className="mc-steps">
        {available.map((i, j) => (
          <button
            key={i}
            aria-current={step === i ? "step" : undefined}
            onClick={() => go(i)}
          >
            <span>{j + 1}</span>
            {steps[i]}
          </button>
        ))}
      </div>
      <div className="mc-layout">
        <article className="mc-stack">
          <h1>
            {
              [
                "Tell us about your kitchen",
                "Where can we find you?",
                "When are you open?",
                "Build your menu",
                "Review your storefront",
              ][step]
            }
          </h1>
          {step === 0 && (
            <>
              {field("restaurant", "Restaurant name", "As diners know it", 100)}
              <h3>What kind of business is it?</h3>
              <div className="mc-cards">
                {types.map((kind, i) => (
                  <button
                    key={kind}
                    aria-pressed={p.kind === kind}
                    onClick={() => patch({ kind })}
                  >
                    <Icon
                      name={
                        [
                          "Register",
                          "Orders",
                          "Menu",
                          "Dashboard",
                          "Campaigns",
                          "Profile",
                        ][i]
                      }
                    />
                    {kind}
                  </button>
                ))}
              </div>
              <h3>What do you serve?</h3>
              <div className="mc-chips">
                {cuisines.map((c) => (
                  <button
                    key={c}
                    aria-pressed={p.cuisines.includes(c)}
                    onClick={() =>
                      patch({
                        cuisines: p.cuisines.includes(c)
                          ? p.cuisines.filter((v) => v !== c)
                          : [...p.cuisines, c],
                      })
                    }
                  >
                    {p.cuisines.includes(c) ? "✓ " : "＋ "}
                    {c}
                  </button>
                ))}
              </div>
              {field(
                "about",
                "Short introduction (optional)",
                "What makes your food special?",
                350,
              )}
              <div className="mc-pair">
                <Upload
                  label="logo"
                  value={p.logo}
                  change={(logo) => patch({ logo })}
                />
                <Upload
                  label="cover"
                  value={p.cover}
                  change={(cover) => patch({ cover })}
                />
              </div>
            </>
          )}
          {step === 1 && (
            <>
              {field(
                "area",
                "Neighbourhood in Lagos",
                "Choose or type an area",
              )}
              <datalist id="areas">
                {[
                  "Ikeja",
                  "Lekki",
                  "Yaba",
                  "Surulere",
                  "Victoria Island",
                  "Ikoyi",
                  "Ajah",
                  "Gbagada",
                  "Ogba",
                  "Isolo",
                  "Magodo",
                  "Festac",
                  "Ikorodu",
                  "Apapa",
                  "Maryland",
                ].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </datalist>
              {field(
                "address",
                "Public street address",
                "Building number, street and landmark",
                200,
              )}
              {p.address && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(
                      p.address + ", " + p.area + ", Lagos, Nigeria",
                    )
                  }
                >
                  Check address in Google Maps ↗
                </a>
              )}
              {field(
                "instructions",
                "Private rider instructions (optional)",
                "Use the side entrance",
                240,
              )}
              {field("contact", "Contact person", "Full name")}
              {field("phone", "Business phone", "0801 234 5678", 24)}
              <button
                className="mc-text"
                onClick={() => patch({ whatsapp: p.phone })}
              >
                Use this number for WhatsApp
              </button>
              {field("whatsapp", "WhatsApp (optional)", "0801 234 5678", 24)}
            </>
          )}
          {step === 2 && (
            <>
              <h3>Usual preparation time</h3>
              <div className="mc-chips">
                {[10, 15, 20, 30, 45, 60].map((prep) => (
                  <button
                    key={prep}
                    aria-pressed={prep === p.prep}
                    onClick={() => patch({ prep })}
                  >
                    {prep} min
                  </button>
                ))}
              </div>
              <h3>Weekly hours · Lagos time</h3>
              <small>
                Tap a day to open or close. An earlier end time means the next
                morning.
              </small>
              <div className="mc-chips">
                <button
                  onClick={() =>
                    patch({
                      hours: days.map(
                        () => p.hours.find(Boolean) || "09:00-21:00",
                      ),
                    })
                  }
                >
                  Copy first open day to all
                </button>
                <button
                  onClick={() =>
                    patch({
                      hours: days.map((_, i) =>
                        i < 5 ? p.hours[i] || "09:00-21:00" : "",
                      ),
                    })
                  }
                >
                  Weekdays only
                </button>
              </div>
              {p.hours.map((h, i) => (
                <div className="mc-hours" key={i}>
                  <button
                    aria-pressed={!!h}
                    onClick={() => schedule(i, h ? "" : "09:00-21:00")}
                  >
                    {days[i]}
                  </button>
                  {h ? (
                    [0, 1].map((j) => (
                      <input
                        type="time"
                        key={j}
                        aria-label={days[i] + (j ? " closes" : " opens")}
                        value={h.split("-")[j]}
                        onChange={(e) =>
                          schedule(
                            i,
                            j
                              ? h.split("-")[0] + "-" + e.target.value
                              : e.target.value + "-" + h.split("-")[1],
                          )
                        }
                      />
                    ))
                  ) : (
                    <span>Closed</span>
                  )}
                </div>
              ))}
            </>
          )}
          {step === 3 && (
            <>
              <details className="mc-import">
                <summary>
                  Import a menu or request help <Icon name="Down" />
                </summary>
                <div className="mc-stack">
                  <label>
                    Import a CSV spreadsheet
                    <input
                      type="file"
                      accept=".csv"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          if (file.size > 120000)
                            throw Error("Choose a smaller CSV.");
                          const rows = (await file.text())
                            .trim()
                            .split(/\r?\n/)
                            .slice(1);
                          if (!rows.length || rows.length + p.meals.length > 30)
                            throw Error(
                              "Start with 1–30 meals including those already added.",
                            );
                          const items = rows.map((line, i) => {
                            const [name, category, price, ...other] = line
                              .split(",")
                              .map((v) => v.trim().replace(/^"|"$/g, ""));
                            if (
                              !name ||
                              name.length > 80 ||
                              !category ||
                              category.length > 48 ||
                              !/^\d+$/.test(price) ||
                              Number(price) < 1 ||
                              Number(price) > 1000000 ||
                              other.length
                            )
                              throw Error(
                                "Check row " +
                                  (i + 2) +
                                  ". Use the template and whole naira prices.",
                              );
                            return {
                              ...blank(),
                              name,
                              category,
                              price: Number(price),
                            };
                          });
                          patch({ meals: [...p.meals, ...items] });
                          fail("");
                        } catch (e) {
                          fail(String(e));
                        }
                      }}
                    />
                  </label>
                  <a
                    download="foodcentive-menu.csv"
                    href="data:text/csv;charset=utf-8,Name%2CCategory%2CPrice%0AJollof%20rice%2CRice%2C3500"
                  >
                    Download CSV template
                  </a>
                  <small>
                    Use the three columns shown. Keep the header and leave out
                    commas inside fields.
                  </small>
                  <label>
                    Ask FoodCentive to help build your menu
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 1500000) {
                          fail("Choose a file under 1.5 MB.");
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => {
                          patch({ menuFile: String(reader.result) });
                          fail("");
                        };
                        reader.onerror = () => fail("Cannot read the menu.");
                        reader.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <small>
                    Attach a PDF, JPEG or PNG up to 1.5 MB for private review by
                    our admin team on submission.
                  </small>
                  {p.menuFile && (
                    <button
                      className="mc-quiet"
                      onClick={() => patch({ menuFile: "" })}
                    >
                      Menu attached · Remove
                    </button>
                  )}
                </div>
              </details>
              {p.meals.map((m, i) => (
                <div key={i} className="mc-row">
                  <button className="mc-text" onClick={() => edit(i)}>
                    {m.name} · {naira(m.price)} · Edit
                  </button>
                  <button
                    className="mc-quiet"
                    aria-label={"Remove " + m.name}
                    onClick={() =>
                      patch({ meals: p.meals.filter((_, j) => i !== j) })
                    }
                  >
                    <Icon name="Close" />
                  </button>
                </div>
              ))}
              <button
                disabled={p.meals.length >= 30}
                className="mc-quiet"
                onClick={() => edit(p.meals.length)}
              >
                ＋ Add a meal
              </button>
              {index !== undefined && (
                <Editor
                  draftKey={
                    key + ":meal:" + index + ":" + (p.meals[index]?.name || "")
                  }
                  categories={p.meals.map((m) => m.category)}
                  initial={p.meals[index] || blank()}
                  close={() => edit(undefined)}
                  save={async (m) => {
                    const meals = [...p.meals];
                    meals[index] = m;
                    patch({ meals });
                  }}
                />
              )}
            </>
          )}
          {step === 4 && (
            <>
              <div className="mc-mobile">
                <Preview p={p} />
              </div>
              {available.slice(0, -1).map((i) => (
                <button
                  className="mc-row mc-quiet"
                  key={i}
                  onClick={() => go(i)}
                >
                  {steps[i]}
                  <span>
                    {issues[i]
                      ? "Incomplete"
                      : i === 3
                        ? p.meals.length +
                          (p.meals.length === 1 ? " meal" : " meals")
                        : "✓"}{" "}
                    · Edit
                  </span>
                </button>
              ))}
              <p>
                {editing
                  ? "Check these details before saving your changes."
                  : "Your restaurant and meals will stay private until FoodCentive approves your application."}
              </p>
            </>
          )}
          <div className="mc-foot">
            {error && <p role="alert">{error}</p>}
            <div className="mc-row">
              {step > 0 && (
                <button
                  className="mc-text"
                  onClick={() => go(available[available.indexOf(step) - 1])}
                >
                  Back
                </button>
              )}
              <button disabled={busy} onClick={next}>
                {busy
                  ? "Saving…"
                  : step === 4
                    ? editing
                      ? "Save changes"
                      : "Submit for approval"
                    : "Continue →"}
              </button>
            </div>
          </div>
        </article>
        <aside>
          <div className="eyebrow">Storefront preview</div>
          <Preview p={p} />
        </aside>
      </div>
    </div>
  );
}
export default function Register() {
  const { user } = useContext(Customer);
  const params = new URLSearchParams(location.search);
  const [stores, list] = useState<Store[]>(),
    [base, select] = useState<Draft>(),
    [mode, view] = useState("home"),
    [error, fail] = useState("");
  async function load(ref: string, action: string) {
    fail("");
    view("loading");
    try {
      const [s, data] = await Promise.all([
        shop<Draft & { info: Partial<Draft> }>("settings", { ref }),
        shop<Management>("manage", { ref, menuOnly: true }).catch((e) => {
          if (action === "edit") return { meals: [] };
          throw e;
        }),
      ]);
      select({ ...initial(user!), ...s, ...s.info, meals: data.meals });
      view(action);
    } catch (e) {
      fail(String(e));
      view("home");
    }
  }
  useEffect(() => {
    if (user?.business)
      api<{ stores: Store[] }>("stores")
        .then((r) => {
          list(r.stores);
          if (params.has("store"))
            load(
              params.get("store")!,
              params.has("preview") ? "preview" : "edit",
            );
          else if (
            (!r.stores.length && !savedSetup(user.id)) ||
            params.has("new")
          ) {
            select(initial(user));
            view("edit");
          }
        })
        .catch((e) => fail(String(e)));
  }, [user?.id]);
  if (user === undefined || mode === "loading")
    return <PageSkeleton kind="restaurant" />;
  const logout = (
    <Form
      submit={async () => {
        await api("logout");
        location.reload();
      }}
    >
      <button className="dismiss">
        {user?.business ? "Sign out" : "Switch account"}
      </button>
    </Form>
  );
  if (!user?.business)
    return (
      <div className="merchant mc-layout">
        <section className="mc-intro mc-stack">
          <div className="eyebrow">FoodCentive for restaurants</div>
          <h1>Put your kitchen on the map.</h1>
          <p>
            Show Lagos what you cook. Build a menu, connect creator videos to
            dishes and receive meal enquiries.
          </p>
          {[
            "Verify your email",
            "Build your storefront and menu",
            "Preview and submit for review",
          ].map((x, i) => (
            <div className="mc-point" key={x}>
              <b>{i + 1}</b>
              {x}
            </div>
          ))}
          <small>
            No registration payment. Payments and delivery are not live.
            Commission rates are still to be announced.
          </small>
          <a href="/contact">Ask about joining ↗</a>
        </section>
        <article className="mc-stack">
          <h2>Register or sign in</h2>
          {user ? (
            <>
              <p>
                You’re signed in as a customer. Request restaurant access in
                account settings.
              </p>
              <a className="pill" href="/settings">
                Account settings
              </a>
              {logout}
            </>
          ) : (
            <>
              <GoogleSignIn restaurant />
              <EmailSignIn business />
            </>
          )}
        </article>
      </div>
    );
  if (!stores && !error) return <PageSkeleton kind="restaurant" />;
  function exit() {
    history.replaceState(null, "", "/restaurant");
    window.scrollTo(0, 0);
    view("home");
  }
  if (mode === "edit" && base)
    return <Setup base={base} user={user} exit={exit} />;
  if (mode === "preview" && base)
    return (
      <div className="merchant column mc-stack">
        <button className="mc-text" onClick={exit}>
          ← Profile
        </button>
        <Preview p={base} />
        <a href={"/menu?store=" + base.ref}>Manage menu →</a>
      </div>
    );
  const draft = savedSetup(user.id);
  const current =
    draft && Number.isInteger(draft.step)
      ? Math.max(0, Math.min(steps.length - 1, draft.step))
      : 0;
  function start() {
    select(initial(user!));
    view("edit");
    window.scrollTo(0, 0);
  }
  return (
    <div className="merchant column mc-stack restaurant-profile">
      <div className="profile-heading">
        <div>
          <h1>Restaurant profile</h1>
          <small>{user.email}</small>
        </div>
        <a href="/settings">Account settings ↗</a>
      </div>
      {error && <p role="alert">{error}</p>}
      {(draft || !stores?.length) && (
        <article className="setup-card">
          <div className="setup-label">
            {draft ? "Saved on this device" : "Getting started"}
          </div>
          <h2>{draft?.restaurant?.trim() || "Set up your restaurant"}</h2>
          <p>
            {draft
              ? "Continue from " +
                steps[current].toLowerCase() +
                " and review your details before submitting."
              : "Add your restaurant details, opening hours and menu for review."}
          </p>
          {draft && (
            <ol aria-label="Setup progress">
              {steps.map((label, i) => (
                <li
                  key={label}
                  aria-current={i === current ? "step" : undefined}
                  className={i < current ? "visited" : ""}
                >
                  {label}
                </li>
              ))}
            </ol>
          )}
          <button onClick={start}>
            {draft ? "Resume setup" : "Start setup"} <Icon name="Arrow" />
          </button>
        </article>
      )}
      {stores?.map((s) => (
        <article key={s.ref} className="location-card">
          <div className="profile-heading">
            <div>
              <h2>{s.restaurant}</h2>
              <small>{s.area}</small>
            </div>
            <span className="store-status" data-state={s.approved}>
              {s.approved === 1
                ? "Approved"
                : s.approved === 0
                  ? "In review"
                  : "Rejected"}
            </span>
          </div>
          <div className="location-actions">
            <button onClick={() => load(s.ref, "edit")}>Edit profile</button>
            <button onClick={() => load(s.ref, "preview")}>Preview</button>
            <a href={"/dashboard?store=" + s.ref}>Dashboard ↗</a>
          </div>
        </article>
      ))}
      {!!stores?.length && !draft && (
        <button className="mc-quiet" onClick={start}>
          ＋ Register another restaurant
        </button>
      )}
      {logout}
    </div>
  );
}
