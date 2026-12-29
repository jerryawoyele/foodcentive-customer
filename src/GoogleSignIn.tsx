import { useEffect, useRef, useState } from "react";
import { api } from "./ui";

type Identity = {
  initialize(settings: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(
    parent: HTMLElement,
    settings: Record<string, string | number>,
  ): void;
};
declare global {
  interface Window {
    google?: { accounts: { id: Identity } };
  }
}

export default function GoogleSignIn({
  restaurant = false,
}: {
  restaurant?: boolean;
}) {
  const target = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState("Loading Google sign-in…");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;

    async function load() {
      const { clientId, nonce } = await api<{
        clientId: string;
        nonce: string;
      }>("google-config");
      if (!active || !target.current) return;
      if (!clientId) {
        setMessage(
          "Google sign-in is awaiting configuration. You can still browse restaurants and campaigns.",
        );
        return;
      }
      if (!window.google) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://accounts.google.com/gsi/client";
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () =>
            reject(new Error("Could not load Google sign-in."));
          document.head.appendChild(script);
        });
      }
      if (!active || !window.google || !target.current) return;
      const identity = window.google.accounts.id;
      identity.initialize({
        client_id: clientId,
        nonce,
        callback: async ({ credential }) => {
          if (!active) return;
          try {
            setMessage("Signing in…");
            await api("google", {
              credential,
              accountType: restaurant ? "restaurant" : "customer",
            });
            location.reload();
          } catch (e) {
            setMessage(e instanceof Error ? e.message : "Sign-in failed.");
          }
        },
      });
      target.current.replaceChildren();
      identity.renderButton(target.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: Math.min(380, target.current.clientWidth),
      });
      setMessage("");
    }
    load().catch(() => {
      if (active) setMessage("Unable to load Google sign-in.");
    });
    return () => {
      active = false;
    };
  }, [attempt, restaurant]);
  return (
    <>
      <div ref={target} className="google-button" />
      {message && <p role="status">{message}</p>}
      {message && !message.endsWith("…") && (
        <button
          className="secondary"
          onClick={() => {
            setMessage("Loading Google sign-in…");
            setAttempt((x) => x + 1);
          }}
        >
          Try again
        </button>
      )}
    </>
  );
}
