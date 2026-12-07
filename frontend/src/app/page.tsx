import { processColorQueue } from "@/shared/lib/color/sorting";
import { loadBillboardArt } from "@/features/albums/services/loadBillboardArt";
import HomeVisualizer from "@/features/visualizer/components/HomeVisualizer";


export default async function Home() {
  const queue = processColorQueue(await loadBillboardArt());
  return <HomeVisualizer queue={queue} />;
}
