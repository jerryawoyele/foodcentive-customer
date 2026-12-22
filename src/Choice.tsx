import { useId, useRef, useState, useEffect } from "react";
import { Icon } from "./ui";
export default function Choice({
  label,
  value,
  options,
  choose,
}: {
  label: string;
  value: string;
  options: string[][];
  choose: (value: string) => void;
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null),
    button = useRef<HTMLButtonElement>(null),
    [open, set] = useState(false);
  const current = options.find((o) => o[0] === value);
  function focus(i: number) {
    root.current
      ?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]")
      [(i + options.length) % options.length]?.focus();
  }
  useEffect(() => {
    if (open) focus(options.findIndex((o) => o[0] === value));
  }, [open]);
  return (
    <div
      className="choice"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set(false);
          button.current?.focus();
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          if (!open) return set(true);
          const index = Number((e.target as HTMLElement).dataset.index);
          focus(
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? options.length - 1
                : index + (e.key === "ArrowDown" ? 1 : -1),
          );
        }
      }}
    >
      <button
        ref={button}
        aria-label={label + ", " + current?.[1]}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={id}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => set(!open)}
      >
        {current?.[1]}
        <Icon name="Down" />
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label}>
          {options.map(([v, name], i) => (
            <button
              key={v}
              role="menuitemradio"
              data-index={i}
              tabIndex={-1}
              aria-checked={v === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                choose(v);
                set(false);
                button.current?.focus();
              }}
            >
              {name}
              <span>{v === value ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
