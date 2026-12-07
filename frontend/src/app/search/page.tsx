import { AlbumSearch } from "@/features/albums/components/AlbumSearch";
import { loadBillboardArt } from "@/features/albums/services/loadBillboardArt";

// Fisher-Yates. Runs on the server, so the shuffled order is in the HTML
// and the client renders the same thing (no hydration mismatch).
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q = "" }, billboard] = await Promise.all([
    searchParams,
    // The gradient is decoration: a DB failure shouldn't take search down with it.
    loadBillboardArt().catch(() => []),
  ]);
  const idleColors = shuffle(billboard.map((item) => item.color)).slice(0, 10);

  return <AlbumSearch initialQuery={q} idleColors={idleColors} />;
}
