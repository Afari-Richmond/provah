import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { Eyebrow } from "@/components/ui/Badge";
import { AvailabilityBadge } from "@/components/profile/AvailabilityBadge";
import { MessageButton } from "@/components/profile/MessageButton";
import { PitchProjectButton } from "@/components/profile/PitchProjectButton";
import type { Profile } from "@/lib/types";

export function PersonCard({
  person,
  viewer,
  viewerProjects,
}: {
  person: Profile;
  viewer: Profile;
  viewerProjects: { id: string; title: string }[];
}) {
  const subtitle =
    person.role === "student"
      ? [person.fieldOfStudy, person.university].filter(Boolean).join(" · ")
      : [person.title, person.company].filter(Boolean).join(" at ");
  const canPitch = viewer.role === "student" && person.role === "professional" && viewerProjects.length > 0;

  return (
    <Card className="flex flex-col gap-3 p-5" shadow="dark">
      <Link href={`/profile/${person.id}`} className="flex items-center gap-3">
        <Avatar name={person.name} seed={person.id} imageUrl={person.avatarUrl ?? undefined} size={48} />
        <div className="min-w-0">
          <Eyebrow>{person.role === "student" ? "Student" : "Professional"}</Eyebrow>
          <div className="truncate font-(family-name:--font-space-grotesk) text-base font-semibold text-[var(--color-ink)]">
            {person.name}
          </div>
          {subtitle && <div className="truncate text-sm text-black/50">{subtitle}</div>}
        </div>
      </Link>

      {person.bio && (
        <p className="line-clamp-2 font-(family-name:--font-space-grotesk) text-sm text-black/60">{person.bio}</p>
      )}

      {person.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {person.skills.slice(0, 4).map((s) => (
            <span
              key={s}
              className="rounded-full bg-[var(--color-surface)] px-2.5 py-1 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-black/60"
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {person.availabilityStatus && <AvailabilityBadge status={person.availabilityStatus} />}

      <div className="mt-1 flex items-center gap-2">
        <MessageButton otherUserId={person.id} />
        {canPitch && <PitchProjectButton professionalId={person.id} projects={viewerProjects} />}
      </div>
    </Card>
  );
}
