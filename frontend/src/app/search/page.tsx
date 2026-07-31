import { AlbumSearch } from "@/features/albums/components/AlbumSearch";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  return <AlbumSearch initialQuery={q} />;
}