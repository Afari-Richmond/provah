import { AdminNavBar } from "@/components/layout/AdminNavBar";
import { Eyebrow } from "@/components/ui/Badge";
import { ReviewQueueClient } from "@/components/admin/ReviewQueueClient";
import { getPendingReviewProjects } from "@/lib/data/projects";
import { requireRole } from "@/lib/auth";

export default async function ReviewQueuePage() {
  await requireRole("admin");
  const queue = await getPendingReviewProjects();

  return (
    <div className="min-h-screen bg-white">
      <AdminNavBar active="/admin/review-queue" />

      <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 sm:px-10">
        <Eyebrow>Moderation</Eyebrow>
        <h1 className="mt-3 font-(family-name:--font-unbounded) text-[32px] font-bold leading-tight text-[var(--color-ink)]">
          Review queue
        </h1>
        <ReviewQueueClient initialQueue={queue} />
      </main>
    </div>
  );
}
