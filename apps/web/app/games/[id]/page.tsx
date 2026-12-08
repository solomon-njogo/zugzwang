import { StoredGameReview } from "@/components/StoredGameReview";

export default async function StoredGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StoredGameReview gameId={decodeURIComponent(id)} />;
}
