import { useEffect, useState, useRef, useContext } from "react";
import { Customer } from "./Customer";
import { shop, type Meal, type Management } from "./Shop";
import { Icon } from "./ui";
import "./merchant.css";
export type Dish = Pick<
  Meal,
  | "name"
  | "price"
  | "category"
  | "description"
  | "extras"
  | "available"
  | "archived"
  | "featured"
> & {
  photo?: string | null;
  id?: number;
  revision?: number;
  has_photo?: boolean;
  ref?: string;
};
export const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
export const blank = (): Dish => ({
  name: "",
  price: 0,
  category: "",
  description: "",
  extras: [],
  available: true,
});
export function Upload({
  label,
  value,
  change,
}: {
  label: string;
  value?: string | null;
  change: (value: string) => void;
}) {
  const [error, fail] = useState(""),
    [busy, set] = useState(false);
  async function read(file: File) {
    set(true);
    fail("");
    try {
      if (file.size > 15000000 || !/^image\/(jpeg|png|webp)$/.test(file.type))
        throw Error("Choose a JPG, PNG or WebP under 15 MB.");
      const img = await createImageBitmap(file),
        canvas = document.createElement("canvas");
      let scale = Math.min(1, 1000 / Math.max(img.width, img.height));
      for (let i = 0; i < 6; i++) {
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL("image/jpeg", 0.82);
        if (url.length < 200000) {
          img.close();
          change(url);
          return;
        }
        scale *= 0.75;
      }
      img.close();
      throw Error("Choose a smaller photo.");
    } catch (e) {
      fail(String(e));
    } finally {
      set(false);
    }
  }
  return (
    <div>
      <label className="mc-upload">
        {value ? <img src={value} alt={label} /> : <Icon name="Up" />}
        <span>
          {busy ? "Preparing…" : (value ? "Replace " : "Add ") + label}
        </span>
        <input
          aria-label={label}
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) read(f);
            e.target.value = "";
          }}
        />
      </label>
      {value && (
        <button type="button" className="mc-text" onClick={() => change("")}>
          Remove {label}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function useDraft<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? initial;
    } catch {
      return initial;
    }
  });
  const [warning, warn] = useState("");
  function update(next: T) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn("");
      return true;
    } catch {
      warn(
        "Could not save this draft on your device. Keep this tab open and check available storage.",
      );
      return false;
    }
  }
  return { value, update, warning, clear: () => localStorage.removeItem(key) };
}
export function Editor({
  initial,
  save,
  close,
  draftKey,
  categories,
}: {
  initial: Dish;
  save: (d: Dish) => Promise<void>;
  close: () => void;
  draftKey: string;
  categories: string[];
}) {
  const { value: d, update, clear, warning } = useDraft(draftKey, initial);
  const [error, fail] = useState(""),
    [busy, set] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  const patch = (v: Partial<Dish>) => update({ ...d, ...v });
  return (
    <dialog
      className="mc-editor merchant"
      ref={modal}
      aria-label="Meal editor"
      onCancel={close}
      onClick={(e) => {
        if (e.target === modal.current && !busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          set(true);
          try {
            if (
              !d.name.trim() ||
              !d.category.trim() ||
              new Set(d.extras.map((x) => x.name.trim().toLowerCase())).size !==
                d.extras.length ||
              d.extras.some((x) => !x.name.trim())
            )
              throw Error("Check dish name, category and option names.");
            await save(d);
            clear();
            close();
          } catch (e) {
            fail(String(e));
          } finally {
            set(false);
          }
        }}
      >
        <div className="mc-row mc-top">
          <h2>{initial.id ? "Edit meal" : "Add a meal"}</h2>
          <button
            type="button"
            aria-label="Close meal editor"
            className="mc-quiet"
            onClick={close}
          >
            <Icon name="Close" />
          </button>
        </div>
        <Upload
          label="meal photo"
          value={d.photo}
          change={(photo) => patch({ photo })}
        />
        <label>
          Meal name
          <input
            required
            maxLength={80}
            placeholder="Smoky party jollof"
            value={d.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <div className="mc-pair">
          <label>
            Regular price (₦)
            <input
              required
              type="number"
              inputMode="numeric"
              min={1}
              max={1000000}
              placeholder="3500"
              value={d.price || ""}
              onChange={(e) => patch({ price: Number(e.target.value) })}
            />
          </label>
          <label>
            Category
            <input
              required
              maxLength={48}
              placeholder="Rice"
              value={d.category}
              onChange={(e) => patch({ category: e.target.value })}
            />
          </label>
        </div>
        <div className="mc-chips">
          {[...new Set([...categories, "Rice", "Grills", "Sides", "Drinks"])]
            .slice(0, 9)
            .map((c) => (
              <button
                type="button"
                key={c}
                aria-pressed={d.category === c}
                onClick={() => patch({ category: c })}
              >
                {c}
              </button>
            ))}
        </div>
        <label>
          Description & allergens
          <textarea
            maxLength={350}
            placeholder="What comes with the dish?"
            value={d.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <h3>Sizes & extras</h3>
        <small>
          Enter the amount added to the regular price. Diners choose one size
          and any extras.
        </small>
        {d.extras.map((x, i) => (
          <div className="mc-option" key={i}>
            <label>
              {x.size ? "Size" : "Extra"}
              <input
                required
                placeholder={x.size ? "Large" : "Plantain"}
                maxLength={40}
                value={x.name}
                onChange={(e) =>
                  patch({
                    extras: d.extras.map((v, j) =>
                      j === i ? { ...v, name: e.target.value } : v,
                    ),
                  })
                }
              />
            </label>
            <label>
              + ₦
              <input
                required
                type="number"
                min={1}
                max={1000000}
                value={x.price || ""}
                onChange={(e) =>
                  patch({
                    extras: d.extras.map((v, j) =>
                      j === i ? { ...v, price: Number(e.target.value) } : v,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              aria-label="Remove option"
              className="mc-quiet"
              onClick={() =>
                patch({ extras: d.extras.filter((_, j) => i !== j) })
              }
            >
              <Icon name="Close" />
            </button>
          </div>
        ))}
        <div className="mc-chips">
          {d.extras.length < 8 &&
            [true, false].map((size) => (
              <button
                type="button"
                key={String(size)}
                onClick={() =>
                  patch({ extras: [...d.extras, { name: "", price: 0, size }] })
                }
              >
                ＋ {size ? "Size" : "Extra"}
              </button>
            ))}
        </div>
        <div className="mc-chips">
          <button
            type="button"
            aria-pressed={d.available}
            onClick={() => patch({ available: !d.available })}
          >
            {d.available ? "✓ Available" : "Sold out"}
          </button>
          <button
            type="button"
            aria-pressed={!!d.featured}
            onClick={() => patch({ featured: !d.featured })}
          >
            ★ Featured
          </button>
        </div>
        <div className="mc-foot">
          {error && <p role="alert">{error}</p>}
          <small>{warning || "Drafts stay on this device"}</small>
          <div className="mc-row">
            <button
              type="button"
              className="mc-text"
              onClick={() => {
                clear();
                close();
              }}
            >
              Discard draft
            </button>
            <button disabled={busy}>{busy ? "Saving…" : "Save meal"}</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
export default function MenuManager({
  data,
  store,
  reload,
}: {
  data: Management;
  store: string;
  reload: () => void;
}) {
  const { user } = useContext(Customer);
  const [chosen, pick] = useState<number[]>([]),
    [selecting, toggle] = useState(false);
  const [query, search] = useState(""),
    [cat, filter] = useState(""),
    [edit, open] = useState<Dish>(),
    [message, say] = useState(""),
    [busy, set] = useState(false);
  const categories = [...new Set(data.meals.map((m) => m.category))];
  const meals = data.meals.filter(
    (m) =>
      (cat === "Archived"
        ? m.archived
        : !m.archived && (!cat || m.category === cat)) &&
      m.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  async function act(fn: () => Promise<void>) {
    set(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(String(e));
    } finally {
      set(false);
    }
  }
  async function save(m: Dish) {
    await shop("save", { ...m, ref: store });
    say(m.name + " saved");
    reload();
  }
  async function start(m: Dish, copy = false) {
    const photo = m.has_photo
      ? (await shop<{ photo: string }>("mealPhoto", { ref: store, id: m.id }))
          .photo
      : null;
    open({
      ...m,
      photo,
      ...(copy
        ? {
            id: undefined,
            revision: undefined,
            name: (m.name + " copy").slice(0, 80),
            archived: false,
          }
        : {}),
    });
  }
  return (
    <section className="merchant mc-stack">
      <div className="mc-row">
        <a href={"/restaurant?store=" + store + "&preview=1"}>
          Preview storefront ↗
        </a>
        <button onClick={() => open(blank())}>＋ Add meal</button>
      </div>
      {edit && (
        <Editor
          initial={edit}
          categories={categories}
          draftKey={
            "dish:" +
            user?.id +
            ":" +
            store +
            ":" +
            (edit.id ?? edit.name) +
            ":" +
            (edit.revision || 0)
          }
          close={() => open(undefined)}
          save={save}
        />
      )}
      {!!data.meals.length && (
        <>
          <input
            aria-label="Search your menu"
            type="search"
            placeholder="Search meals"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              pick([]);
            }}
          />
          <div className="mc-chips">
            {["", ...categories, "Archived"].map((c) => (
              <button
                key={c}
                aria-pressed={cat === c}
                onClick={() => {
                  filter(c);
                  pick([]);
                  toggle(false);
                }}
              >
                {c || "All meals"}
              </button>
            ))}
          </div>
        </>
      )}
      {!!data.meals.length && cat !== "Archived" && (
        <div className="mc-chips">
          <button
            onClick={() => {
              toggle(!selecting);
              pick([]);
            }}
          >
            {selecting ? "Cancel selection" : "Select meals"}
          </button>
          {selecting &&
            [true, false].map((available) => (
              <button
                key={String(available)}
                disabled={busy || !chosen.length}
                onClick={() =>
                  act(async () => {
                    const r = await shop<{ count: number }>("availability", {
                      ref: store,
                      ids: chosen,
                      available,
                    });
                    say(r.count + " updated");
                    pick([]);
                    toggle(false);
                    reload();
                  })
                }
              >
                {available ? "Make available" : "Mark sold out"} (
                {chosen.length})
              </button>
            ))}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {!meals.length && (
        <article>
          {data.meals.length
            ? "No matching dishes."
            : "Start with your best seller. Add a photo, a price and the options diners can choose."}
        </article>
      )}
      {meals.map((m) => (
        <article key={m.id} className="mc-stack">
          {selecting && (
            <label className="mc-toggle-line">
              <input
                type="checkbox"
                checked={chosen.includes(m.id)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...chosen, m.id]
                      : chosen.filter((id) => id !== m.id),
                  )
                }
              />
              Select {m.name}
            </label>
          )}
          {m.has_photo && <Thumbnail meal={m} />}
          <div className="mc-row">
            <div>
              {m.featured ? "★ " : ""}
              <small>{m.category}</small>
              <h3>{m.name}</h3>
              <b>{naira(m.price)}</b> ·{" "}
              {data.videos.filter((v) => v.meal === m.id).length} videos
            </div>
            {!m.archived && (
              <button
                className="mc-toggle"
                aria-pressed={m.available}
                disabled={busy}
                onClick={() =>
                  act(() => save({ ...m, available: !m.available }))
                }
              >
                {m.available ? "Available" : "Sold out"}
              </button>
            )}
          </div>
          <div className="mc-chips">
            {!m.archived && (
              <>
                <button disabled={busy} onClick={() => act(() => start(m))}>
                  Edit meal
                </button>
                <button
                  disabled={busy}
                  onClick={() => act(() => start(m, true))}
                >
                  Duplicate
                </button>
              </>
            )}
            <button
              disabled={busy}
              onClick={() => act(() => save({ ...m, archived: !m.archived }))}
            >
              {m.archived ? "Restore" : "Archive"}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

function Thumbnail({ meal }: { meal: Meal }) {
  const ref = useRef<HTMLImageElement>(null);
  const [src, set] = useState("");
  useEffect(() => {
    let active = true;
    const observer = new IntersectionObserver(([row]) => {
      if (!row.isIntersecting) return;
      observer.disconnect();
      shop<{ photo: string }>("mealPhoto", { id: meal.id, ref: meal.ref })
        .then((r) => {
          if (active) set(r.photo);
        })
        .catch(() => {});
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [meal.id, meal.revision]);
  return <img ref={ref} className="mc-thumb" src={src || undefined} alt="" />;
}
