"use client";

import { useEffect, useRef, useState } from "react";

// Sent instantly on tap (unlike EmojiPicker, which inserts into the draft)
// — a sticker IS the message, rendered larger than inline text. Rendered as
// an SVG data URI at send time so these behave like any other image
// attachment with no separate asset pipeline needed.
const STICKERS = ["🎉", "🥳", "👏", "🔥", "💯", "🙌", "😂", "❤️", "👍", "🚀", "😢", "🤝"];

export function StickerPicker({ onSelect }: { onSelect: (emoji: string) => void }) {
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
        aria-label="Send a sticker"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg hover:bg-black/5"
      >
        🎊
      </button>
      {open && (
        <div
          className="pv-border pv-shadow-sm absolute bottom-full right-0 z-20 mb-2 grid w-[220px] grid-cols-6 gap-1 rounded-2xl bg-white p-2"
          role="menu"
        >
          {STICKERS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              role="menuitem"
              onClick={() => {
                onSelect(emoji);
                setOpen(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-xl hover:bg-[var(--color-surface)]"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
