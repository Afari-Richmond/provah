import { AppNavBar } from "@/components/layout/AppNavBar";
import { PeopleClient } from "@/components/people/PeopleClient";
import { PeopleYouMayKnow } from "@/components/people/PeopleYouMayKnow";
import { requireProfile } from "@/lib/auth";
import {
  getBrowsablePeople,
  getPeopleFilterFacets,
  getPeopleRecommendations,
  PEOPLE_PAGE_SIZE,
} from "@/lib/data/people";
import { getProjectsByStudent } from "@/lib/data/projects";

export default async function PeoplePage() {
  const viewer = await requireProfile();

  const [people, facets, viewerProjects, recommendations] = await Promise.all([
    getBrowsablePeople({ viewerId: viewer.id, limit: PEOPLE_PAGE_SIZE }),
    getPeopleFilterFacets(viewer.id),
    viewer.role === "student" ? getProjectsByStudent(viewer.id) : Promise.resolve([]),
    getPeopleRecommendations(viewer.id),
  ]);

  const pitchableProjects = viewerProjects
    .filter((p) => p.status === "published")
    .map((p) => ({ id: p.id, title: p.title }));

  return (
    <div className="min-h-screen bg-white">
      <AppNavBar active="/people" />
      <main id="main-content" className="mx-auto max-w-6xl px-6 py-10 sm:px-10">
        <h1 className="font-(family-name:--font-unbounded) text-[28px] font-bold leading-tight text-[var(--color-ink)]">
          People
        </h1>
        <p className="mt-1 font-(family-name:--font-space-grotesk) text-sm text-black/50">
          Find other student builders and industry professionals on Provah — message them, or pitch a
          project directly instead of waiting for them to come across it.
        </p>

        <PeopleYouMayKnow people={recommendations} />

        <div className="mt-6">
          <PeopleClient
            initialPeople={people}
            viewer={viewer}
            viewerProjects={pitchableProjects}
            hasMore={people.length >= PEOPLE_PAGE_SIZE}
            roleCounts={facets.roleCounts}
          />
        </div>
      </main>
    </div>
  );
}
