import { useState, useRef, useId } from "react";
import { Form, api } from "./ui";

async function prepareArtwork(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 15000000
  )
    throw Error("Choose a JPEG, PNG or WebP image under 15 MB.");
  const img = await createImageBitmap(file).catch(() => {
    throw Error("Could not open this image. Choose another file.");
  });
  const scale = Math.min(1, 1920 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const quality of [0.92, 0.82, 0.7]) {
    const result = canvas.toDataURL("image/jpeg", quality);
    if (result.length <= 2850000) return result;
  }
  throw Error("Try a smaller image.");
}
export function Creator({
  save,
  social = false,
  initial,
}: {
  save: (v: object) => Promise<void>;
  social?: boolean;
  initial?: import("./ui").Campaign;
}) {
  const heading = useId();
  const [removeArt, remove] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    version = useRef(0);
  const [art, setArt] = useState(""),
    [issue, fail] = useState(""),
    [processing, processImage] = useState(false);
  function clearArt() {
    version.current++;
    setArt("");
    fail("");
    processImage(false);
    if (picker.current) picker.current.value = "";
  }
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
        {initial ? "Edit campaign" : "Create Campaign"}
      </button>
      <dialog
        ref={modal}
        aria-labelledby={heading}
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
            <h2 id={heading}>
              {initial ? "Edit campaign" : "Create Campaign"}
            </h2>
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
              if (processing || issue)
                throw Error("Finish or remove the artwork first.");
              await save({
                ...v,
                budget: Number(v.budget),
                artwork: art || undefined,
                id: initial?.id,
                removeArt: removeArt && !art,
              });
              clearArt();
              modal.current?.close();
            } finally {
              setSaving(false);
            }
          }}
        >
          <label>
            Campaign name
            <input
              defaultValue={initial?.title}
              ref={title}
              name="title"
              maxLength={80}
              required
            />
          </label>
          <label>
            Brief and reward terms
            <textarea
              defaultValue={initial?.terms}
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
              defaultValue={initial?.budget}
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
            <div className="artwork">
              <label>
                {initial
                  ? "Replace artwork (optional)"
                  : "Campaign artwork (optional)"}
                <input
                  type="file"
                  ref={picker}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return clearArt();
                    const request = ++version.current;
                    fail("");
                    setArt("");
                    processImage(true);
                    try {
                      const result = await prepareArtwork(file);
                      if (version.current === request) setArt(result);
                    } catch (err) {
                      if (version.current === request) fail(String(err));
                    } finally {
                      if (version.current === request) processImage(false);
                    }
                  }}
                />
              </label>
              <small>
                JPEG, PNG or WebP · Up to 15 MB. Published artwork is public and
                downloadable.
              </small>
              {initial?.has_artwork && !art && (
                <button
                  type="button"
                  className="sample-brief"
                  onClick={() => remove(!removeArt)}
                >
                  {removeArt
                    ? "Keep existing artwork"
                    : "Remove existing artwork"}
                </button>
              )}
              {processing && <p role="status">Preparing artwork…</p>}
              {issue && <p role="alert">{issue}</p>}
              {art && <img alt="Artwork preview" src={art} />}
              {(issue || art || processing) && (
                <button
                  type="button"
                  className="sample-brief"
                  onClick={clearArt}
                >
                  Remove artwork
                </button>
              )}
            </div>
          )}
          <div className="pair">
            <label>
              Starts
              <input
                type="date"
                defaultValue={initial?.start}
                name="start"
                required
              />
            </label>
            <label>
              Ends
              <input
                type="date"
                defaultValue={initial?.end}
                name="end"
                required
              />
            </label>
          </div>
          <button disabled={processing || !!issue}>
            {initial ? "Save changes" : "Publish campaign"}
          </button>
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
