import { useState, useRef } from "react";
import { Form, api } from "./ui";
export function Creator({
  save,
  social = false,
}: {
  save: (v: object) => Promise<void>;
  social?: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLInputElement>(null),
    terms = useRef<HTMLTextAreaElement>(null);
  const [saving, setSaving] = useState(false);
  return (
    <>
      <button
        className="launch-campaign"
        aria-haspopup="dialog"
        onClick={() => modal.current?.showModal()}
      >
        Create Campaign
      </button>
      <dialog
        ref={modal}
        aria-labelledby="campaign-heading"
        className="campaign-modal"
        onCancel={(e) => {
          if (saving) e.preventDefault();
        }}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">
              {social ? "FoodCentive · Social" : "Restaurant"}
            </div>
            <h2 id="campaign-heading">Create Campaign</h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={() => modal.current?.close()}
          >
            ×
          </button>
        </div>
        <Form
          submit={async (v) => {
            setSaving(true);
            try {
              await save({ ...v, budget: Number(v.budget) });
              modal.current?.close();
            } finally {
              setSaving(false);
            }
          }}
        >
          <label>
            Campaign name
            <input ref={title} name="title" maxLength={80} required />
          </label>
          <label>
            Brief and reward terms
            <textarea
              ref={terms}
              rows={5}
              name="terms"
              required
              maxLength={500}
            />
          </label>
          {social && (
            <button
              className="sample-brief"
              type="button"
              onClick={() => {
                if (title.current && !title.current.value)
                  title.current.value = "Show Lagos Around FoodCentive";
                if (terms.current) {
                  if (
                    terms.current.value &&
                    !confirm("Replace the current brief with the sample?")
                  )
                    return;
                  terms.current.value =
                    "Show Lagos how you use FoodCentive in a 20–45 second vertical video. Start with a dish that caught your eye on Trending, open Discover to find the restaurant, then show how to join a campaign. Tell viewers what you liked in your own words. Post publicly on TikTok, Instagram Reels or YouTube Shorts with #FoodCentive and #Ad, then submit your link before the deadline. One original video per creator. Approved creators split the total budget equally after the campaign closes.";
                  terms.current.focus();
                }
              }}
            >
              Use sample brief
            </button>
          )}
          <label>
            Total campaign budget (₦)
            <input
              type="number"
              name="budget"
              inputMode="numeric"
              min="1"
              max="999999999"
              step="1"
              placeholder="e.g. 100000"
              required
            />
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
      </dialog>
    </>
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
