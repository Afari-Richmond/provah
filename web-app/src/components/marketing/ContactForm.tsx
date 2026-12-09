"use client";

import { useActionState } from "react";
import { submitContactForm, type ContactFormState } from "@/lib/actions/contact";

const initialState: ContactFormState = { status: "idle" };

const inputStyle: React.CSSProperties = {
  width: "100%",
  borderRadius: 16,
  border: "2px solid rgba(22,22,22,0.15)",
  padding: "12px 16px",
  fontSize: 15,
  fontFamily: "'Space Grotesk', sans-serif",
  outline: "none",
  boxSizing: "border-box",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 6,
  fontFamily: "'Space Mono', monospace",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.05em",
  textTransform: "uppercase",
  color: "#161616",
};

export function ContactForm() {
  const [state, formAction, pending] = useActionState(submitContactForm, initialState);

  if (state.status === "success") {
    return (
      <div
        style={{
          borderRadius: 20,
          border: "3px solid #161616",
          background: "#fff",
          padding: 32,
          boxShadow: "6px 6px 0 #161616",
          textAlign: "center",
        }}
      >
        <p
          style={{
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: 20,
            color: "#161616",
            margin: 0,
          }}
        >
          Message sent
        </p>
        <p style={{ marginTop: 10, fontSize: 15, lineHeight: "24px", color: "rgba(22,22,22,0.6)" }}>
          Thanks for reaching out — we usually reply within a couple of business days.
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      style={{
        borderRadius: 20,
        border: "3px solid #161616",
        background: "#fff",
        padding: 32,
        boxShadow: "6px 6px 0 #161616",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <div>
        <label htmlFor="contact-name" style={labelStyle}>
          Name
        </label>
        <input id="contact-name" name="name" type="text" required placeholder="Your name" style={inputStyle} />
      </div>
      <div>
        <label htmlFor="contact-email" style={labelStyle}>
          Email
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          placeholder="you@email.com"
          style={inputStyle}
        />
      </div>
      <div>
        <label htmlFor="contact-message" style={labelStyle}>
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          placeholder="What's on your mind?"
          style={{ ...inputStyle, resize: "vertical", minHeight: 120 }}
        />
      </div>

      {state.status === "error" && (
        <p style={{ fontSize: 13, color: "#D64545", margin: 0 }}>{state.message}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        style={{
          alignSelf: "flex-start",
          borderRadius: 999,
          border: "3px solid #161616",
          background: "#FFA800",
          padding: "13px 28px",
          fontFamily: "'Space Mono', monospace",
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: "0.03em",
          textTransform: "uppercase",
          color: "#161616",
          cursor: pending ? "default" : "pointer",
          opacity: pending ? 0.6 : 1,
        }}
      >
        {pending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
