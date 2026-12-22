import { useState } from "react";
import { Form, api } from "./ui";
export function Creator({
  save,
  social = false,
}: {
  save: (v: object) => Promise<void>;
  social?: boolean;
}) {
  return (
    <details className="creator">
      <summary>
        {social
          ? "＋ Create FoodCentive social campaign"
          : "＋ Create a restaurant campaign"}
      </summary>
      <Form
        submit={async (v) => {
          await save(v);
        }}
      >
        <label>
          Campaign name
          <input name="title" maxLength={80} required />
        </label>
        <label>
          Brief and reward terms
          <textarea name="terms" required maxLength={500} />
        </label>
        {social && (
          <label>
            Public link to shareable artwork or media kit
            <input
              type="url"
              name="asset"
              required
              pattern="https://.+"
              placeholder="https://"
              maxLength={1000}
            />
          </label>
        )}
        <div className="pair">
          <label>
            Starts
            <input type="date" name="start" required />
          </label>
          <label>
            Ends
            <input type="date" name="end" required />
          </label>
        </div>
        <button>Publish campaign</button>
      </Form>
    </details>
  );
}
export function Proof({
  code,
  store,
  keyValue,
}: {
  code: string;
  store?: string;
  keyValue?: string;
}) {
  const [photo, set] = useState(""),
    [error, fail] = useState(false);
  return (
    <div>
      <button
        onClick={async () => {
          if (photo) return set("");
          try {
            fail(false);
            set(
              (
                await api<{ photo: string }>(
                  "proof",
                  { code, ref: store },
                  keyValue,
                )
              ).photo,
            );
          } catch {
            fail(true);
          }
        }}
      >
        {photo ? "Hide" : "View"} receipt
      </button>
      {error && <p role="alert">Receipt unavailable.</p>}
      {photo && (
        <img
          alt="Purchase receipt"
          style={{ display: "block", width: "100%", height: "auto" }}
          src={photo}
        />
      )}
    </div>
  );
}
