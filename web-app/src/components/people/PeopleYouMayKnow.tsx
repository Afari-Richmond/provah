import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { ConnectButton } from "@/components/profile/ConnectButton";
import type { PersonRecommendation } from "@/lib/data/people";

export function PeopleYouMayKnow({ people }: { people: PersonRecommendation[] }) {
  if (people.length === 0) return null;

  return (
    <div className="mt-8">
      <h2 className="font-(family-name:--font-unbounded) text-lg font-bold text-[var(--color-ink)]">
        People you may know
      </h2>
      <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
        {people.map((person) => {
          const subtitle =
            person.role === "student"
              ? [person.fieldOfStudy, person.university].filter(Boolean).join(" · ")
              : [person.title, person.company].filter(Boolean).join(" at ");
          return (
            <Card key={person.id} className="flex w-56 shrink-0 flex-col gap-3 p-4" shadow="dark">
              <Link href={`/profile/${person.id}`} className="flex flex-col items-center gap-2 text-center">
                <Avatar name={person.name} seed={person.id} imageUrl={person.avatarUrl ?? undefined} size={56} />
                <div className="min-w-0">
                  <p className="truncate font-(family-name:--font-space-grotesk) text-sm font-semibold text-[var(--color-ink)]">
                    {person.name}
                  </p>
                  {subtitle && (
                    <p className="truncate font-(family-name:--font-space-grotesk) text-xs text-black/50">
                      {subtitle}
                    </p>
                  )}
                  {person.mutualCount > 0 && (
                    <p className="mt-0.5 font-(family-name:--font-space-mono) text-[10px] font-bold uppercase tracking-[0.03em] text-[var(--color-primary)]">
                      {person.mutualCount} mutual connection{person.mutualCount === 1 ? "" : "s"}
                    </p>
                  )}
                </div>
              </Link>
              <ConnectButton otherUserId={person.id} initialStatus="none" initialConnectionId={null} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
