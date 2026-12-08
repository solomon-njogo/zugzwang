import { GamesArchiveView } from "@/components/GamesArchiveView";
import { parseFiltersFromRecord } from "@/lib/api";

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialFilters = parseFiltersFromRecord(await searchParams);
  return <GamesArchiveView initialFilters={initialFilters} />;
}
