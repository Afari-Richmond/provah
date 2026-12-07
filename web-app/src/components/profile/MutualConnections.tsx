import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import type { MutualConnection } from "@/lib/data/connections";

export function MutualConnections({
  count,
  sample,
}: {
  count: number;
  sample: MutualConnection[];
}) {
  if (count === 0) return null;

  return (
    <div className="mt-3 flex items-center gap-2">
      <div className="flex -space-x-2">
        {sample.map((person) => (
          <Link
            key={person.id}
            href={`/profile/${person.id}`}
            title={person.name}
            className="block rounded-full ring-2 ring-white"
          >
            <Avatar name={person.name} seed={person.id} imageUrl={person.avatarUrl ?? undefined} size={24} />
          </Link>
        ))}
      </div>
      <p className="font-(family-name:--font-space-grotesk) text-xs text-black/50">
        {sample.length > 0 && (
          <>
            <Link href={`/profile/${sample[0].id}`} className="font-semibold text-[var(--color-ink)] hover:underline">
              {sample[0].name}
            </Link>
            {count > 1 ? ` and ${count - 1} other${count - 1 === 1 ? "" : "s"} you know` : " is a mutual connection"}
          </>
        )}
      </p>
    </div>
  );
}
