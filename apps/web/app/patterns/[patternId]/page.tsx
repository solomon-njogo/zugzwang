import { PatternDetailView } from "@/components/PatternDetailView";
import { parseFiltersFromRecord } from "@/lib/api";

export default async function PatternDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ patternId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ patternId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const decodedPatternId = decodeURIComponent(patternId);
  const initialFilters = parseFiltersFromRecord(resolvedSearchParams);

  return (
    <PatternDetailView
      patternId={decodedPatternId}
      initialFilters={initialFilters}
    />
  );
}
