import { InputHTMLAttributes, TextareaHTMLAttributes, ReactNode, SelectHTMLAttributes, useId } from "react";

function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: string; htmlFor: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between">
      <label
        htmlFor={htmlFor}
        className="font-(family-name:--font-space-mono) text-xs font-bold uppercase tracking-[0.05em] text-[var(--color-ink)]"
      >
        {children}
      </label>
      {hint && (
        <span className="font-(family-name:--font-space-grotesk) text-xs text-black/40">
          {hint}
        </span>
      )}
    </div>
  );
}

// text-base (16px) is deliberate, not a default — anything smaller makes
// iOS Safari auto-zoom the viewport on focus.
const fieldClass =
  "w-full rounded-2xl border-2 border-[var(--color-ink)]/15 bg-white px-4 py-3 font-(family-name:--font-space-grotesk) text-base text-[var(--color-ink)] placeholder:text-black/30 outline-none transition-colors focus:border-[var(--color-primary)]";

export function TextField({
  label,
  hint,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div>
      <Label hint={hint} htmlFor={fieldId}>{label}</Label>
      <input id={fieldId} className={fieldClass} {...props} />
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div>
      <Label hint={hint} htmlFor={fieldId}>{label}</Label>
      <textarea id={fieldId} className={`${fieldClass} min-h-[120px] resize-y`} {...props} />
    </div>
  );
}

// `appearance-none` drops the native dropdown caret entirely (no arrow at
// all, not just a misplaced one), so every select gets this same custom one
// drawn via background-image instead — positioned a bit further in from the
// edge than a native caret normally sits.
export const selectChevronStyle = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23161216' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 16px center",
};

export function SelectField({
  label,
  hint,
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div>
      <Label hint={hint} htmlFor={fieldId}>{label}</Label>
      <select
        id={fieldId}
        className={`${fieldClass} appearance-none pr-10`}
        style={selectChevronStyle}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
