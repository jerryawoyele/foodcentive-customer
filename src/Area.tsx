import { useState, useRef, useContext } from "react";
import { Customer } from "./Customer";
import { api, Form, Icon } from "./ui";
import areas from "./areas.json";
export default function Area() {
  const { user, prompt } = useContext(Customer);
  const modal = useRef<HTMLDialogElement>(null);
  const [area, set] = useState(""),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  return (
    <>
      <button
        className="area-pill"
        title={user?.area ? user.area + ", Lagos" : "Not Set"}
        aria-label={
          "Location: " + (user?.area ? user.area + ", Lagos" : "Not Set")
        }
        onClick={() => {
          if (!user) return prompt();
          set(user.area);
          say("");
          modal.current?.showModal();
        }}
      >
        <Icon name="Pin" />
        <span>{user?.area ? user.area + ", Lagos" : "Not Set"}</span>
      </button>
      <dialog className="campaign-modal" ref={modal} aria-label="Location">
        <div className="modal-head">
          <h2>Your area</h2>
          <button aria-label="Close" onClick={() => modal.current?.close()}>
            ×
          </button>
        </div>
        <Form
          submit={async () => {
            await api("area", { area });
            location.reload();
          }}
        >
          <p>
            Choose your local government in Lagos or use an approximate network
            location. We only save your selection and never request GPS.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                const { suggestion } = await api<{ suggestion: string }>(
                  "area",
                  { suggest: true },
                );
                if (suggestion) set(suggestion);
                say(
                  suggestion
                    ? "Check the suggested area before saving."
                    : "We couldn’t identify your local government. Select it below.",
                );
              } catch {
                say("Select your area manually.");
              } finally {
                wait(false);
              }
            }}
          >
            {busy ? "Checking…" : "Use approximate location"}
          </button>
          <p role="status">{message}</p>
          <label>
            Local government
            <select value={area} onChange={(e) => set(e.target.value)}>
              <option value="">Not Set</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}, Lagos
                </option>
              ))}
            </select>
          </label>
          <button disabled={busy}>Save location</button>
        </Form>
      </dialog>
    </>
  );
}
