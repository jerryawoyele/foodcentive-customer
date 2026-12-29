import { useState, useRef, useContext, useEffect } from "react";
import { Customer } from "./Customer";
import { api, Form, Icon } from "./ui";
import areas from "./areas.json";
export function areaLabel(value: string) {
  return !value ? "Not Set" : value === "Lagos" ? "Lagos" : value + ", Lagos";
}
export function AreaSelect({
  area,
  change,
}: {
  area: string;
  change: (area: string) => void;
}) {
  return (
    <label>
      Local government
      <select value={area} onChange={(e) => change(e.target.value)}>
        <option value="">Not Set</option>
        {area && !areas.includes(area) && (
          <option value={area}>{areaLabel(area)}</option>
        )}
        {areas.map((a) => (
          <option key={a} value={a}>
            {areaLabel(a)}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Area() {
  const { user } = useContext(Customer);
  const modal = useRef<HTMLDialogElement>(null);
  const [guest, save] = useState(
    () => sessionStorage.getItem("guest-area") || "",
  );
  const [area, set] = useState(""),
    [manual, toggle] = useState(false);
  useEffect(() => {
    if (!user?.promptArea || user.area || !modal.current || modal.current.open)
      return;
    modal.current.showModal();
    // Acknowledge only after display so sign-in redirects can't consume it.
    void api("area", { promptShown: true }).catch(() => {
      // A failed acknowledgement can be retried on the next page load.
    });
  }, [user?.id, user?.promptArea, user?.area]);
  const label =
    user === undefined
      ? sessionStorage.getItem("fc-area") === null
        ? "…"
        : areaLabel(sessionStorage.getItem("fc-area") || "")
      : areaLabel(user ? user.area : guest);
  return (
    <>
      <button
        className="area-pill"
        aria-label={"Location: " + label}
        title={label}
        onClick={() => {
          set(user ? user.area : guest);
          toggle(true);
          modal.current?.showModal();
        }}
      >
        <Icon name="Pin" />
        <span>{label}</span>
      </button>
      <dialog className="campaign-modal" ref={modal} aria-label="Location">
        <div className="modal-head">
          <h2>Your area</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => modal.current?.close()}
          >
            ×
          </button>
        </div>
        <Form
          submit={async () => {
            let next = area;
            if (!manual) {
              try {
                next = (
                  await api<{ suggestion: string }>("area", { suggest: true })
                ).suggestion;
              } catch {
                next = "";
              }
              if (!modal.current?.open) return;
              if (!next) {
                toggle(true);
                return;
              }
            }
            if (!user) {
              sessionStorage.setItem("guest-area", next);
              sessionStorage.setItem("fc-area", next);
              save(next);
              window.dispatchEvent(new Event("area-change"));
              modal.current?.close();
              return;
            }
            await api("area", { area: next });
            sessionStorage.setItem("fc-area", next);
            location.reload();
          }}
        >
          {manual ? (
            <>
              <p>
                Choose your Lagos area. This does not set a delivery address.
              </p>
              <AreaSelect area={area} change={set} />
              {user && (
                <button
                  type="button"
                  className="area-mode"
                  onClick={() => toggle(false)}
                >
                  Find my area automatically
                </button>
              )}
            </>
          ) : (
            <>
              <p>
                Use your network to find and save your city or area. We never
                request GPS coordinates.
              </p>
              {user?.area && <p>Current area · {label}</p>}
              <button
                type="button"
                className="area-mode"
                onClick={() => toggle(true)}
              >
                Choose a neighbourhood
              </button>
            </>
          )}
          <button>{manual ? "Save area" : "Use approximate location"}</button>
        </Form>
      </dialog>
    </>
  );
}
