import { InsightsDashboard } from "@/components/InsightsDashboard";
import { parseFiltersFromRecord } from "@/lib/api";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialFilters = parseFiltersFromRecord(await searchParams);
  return <InsightsDashboard initialFilters={initialFilters} />;
}
