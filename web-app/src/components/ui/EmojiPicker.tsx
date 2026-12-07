"use client";

import { useEffect, useRef, useState } from "react";

const EMOJI = [
  "😀", "😂", "😍", "🥳", "😎", "🤔", "😅", "😭",
  "👍", "👏", "🙌", "🔥", "🎉", "💯", "🙏", "❤️",
  "✅", "🚀", "💡", "⭐", "😮", "😢", "👀", "🤝",
];

/**
 * Small, dependency-free emoji grid — no picker library pulled in just for
 * this. Inserts the chosen emoji at the caret via `onSelect` and leaves
 * focus management to the caller.
 */
export function EmojiPicker({ onSelect }: { onSelect: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Add emoji"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg hover:bg-black/5"
      >
        🙂
      </button>
      {open && (
        <div
          className="pv-border pv-shadow-sm absolute bottom-full right-0 z-20 mb-2 grid w-[220px] grid-cols-8 gap-1 rounded-2xl bg-white p-2"
          role="menu"
        >
          {EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              role="menuitem"
              onClick={() => {
                onSelect(emoji);
                setOpen(false);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-lg hover:bg-[var(--color-surface)]"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
