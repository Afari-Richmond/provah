"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Shared dialog shell: backdrop, centering, one z-index token, Escape-to-close,
 * backdrop-click-to-close, and a focus trap that moves focus in on open and
 * restores it to the trigger on close. Callers still bring their own <Card>
 * content — this only owns the overlay mechanics every ad-hoc modal in this
 * app used to reimplement separately.
 */
export function Modal({
  open,
  onClose,
  children,
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;
    const focusable = node?.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    (focusable ?? node)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(
        node.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute("disabled"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      // No items-center here — centering a flex item with align-items while
      // its container scrolls makes the overflowed start of that item
      // unreachable by scroll in some browsers. margin-auto on the dialog
      // itself (below) centers it the same way without that trap.
      className="fixed inset-0 z-[var(--z-modal)] flex justify-center overflow-y-auto bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        // my-auto, not the backdrop's items-center alone: on a viewport
        // shorter than the dialog's own content (a long form, or just a
        // short/landscape mobile viewport), centering with no scroll left
        // the top of the dialog — title included — clipped above the
        // visible viewport with no way to reach it. overflow-y-auto on the
        // backdrop plus my-auto here keeps it centered when it fits and
        // lets it scroll into view in full when it doesn't.
        className="my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
