import { ContactForm } from "@/components/marketing/ContactForm";

export const metadata = {
  title: "Contact | Provah",
  description: "Get in touch with the Provah team.",
};

export default function ContactPage() {
  return (
    <div style={{ background: "#fff", minHeight: "100vh" }}>
      <div
        style={{
          maxWidth: 560,
          margin: "0 auto",
          padding: "64px 24px 96px",
          fontFamily: "'Space Grotesk', sans-serif",
          color: "#161616",
        }}
      >
        <p
          style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "rgba(22,22,22,0.5)",
            margin: 0,
          }}
        >
          Get in touch
        </p>
        <h1
          style={{
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: 36,
            letterSpacing: "-0.4px",
            margin: "12px 0 12px",
          }}
        >
          Contact us
        </h1>
        <p
          style={{
            fontSize: 15,
            lineHeight: "26px",
            color: "rgba(22,22,22,0.7)",
            margin: "0 0 32px",
          }}
        >
          Questions, feedback, partnership ideas — send us a message and we&apos;ll get back to
          you. You can also email us directly at{" "}
          <a href="mailto:hello@provah.live" style={{ color: "#6C4CE0" }}>
            hello@provah.live
          </a>
          .
        </p>

        <ContactForm />
      </div>
    </div>
  );
}
