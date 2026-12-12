import { Suspense } from "react";
import { CharacterList } from "@/components/character-list";
import { getCurrentSession } from "@/lib/current-session";
import {
  listCachedCharactersWithCounts,
  listCachedStaffVisibleCharactersWithCounts,
} from "@/lib/queries/characters";

export default function HomePage() {
  return (
    <Suspense fallback={<CharacterListFallback />}>
      <HomeCharacterList />
    </Suspense>
  );
}

async function HomeCharacterList() {
  const session = await getCurrentSession();
  const canViewAdminOnly = session?.user?.role === "admin" || session?.user?.role === "editor";
  const characters = canViewAdminOnly
    ? await listCachedStaffVisibleCharactersWithCounts()
    : await listCachedCharactersWithCounts();

  return (
    <div className="motion-page page-shell flex max-w-7xl flex-col gap-6">
      <CharacterList characters={characters} />
    </div>
  );
}

function CharacterListFallback() {
  return (
    <div className="page-shell flex max-w-7xl flex-col gap-4" aria-live="polite">
      <div className="surface h-10 animate-pulse rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="surface aspect-[21/9] min-h-32 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
