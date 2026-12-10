import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { NotFoundFace } from "@/components/NotFoundFace";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <div
        className="flex items-center justify-center font-(family-name:--font-unbounded) font-extrabold leading-none text-[var(--color-ink)]"
        style={{ fontSize: "clamp(72px, 16vw, 150px)", gap: "0.02em" }}
      >
        <span>4</span>
        <NotFoundFace />
        <span>4</span>
      </div>
      <h1 className="font-(family-name:--font-unbounded) text-2xl font-bold text-[var(--color-ink)]">
        This page wandered off.
      </h1>
      <p className="max-w-md font-(family-name:--font-space-grotesk) text-sm text-black/60">
        Whatever you were looking for isn&apos;t here anymore, or never was. It may have been
        moved, deleted, or the link was wrong.
      </p>
      <div className="mt-2 flex gap-3">
        <Link href="/discover">
          <Button variant="secondary">Browse Discover</Button>
        </Link>
        <Link href="/dashboard">
          <Button variant="primary">Go home</Button>
        </Link>
      </div>
    </div>
  );
}
