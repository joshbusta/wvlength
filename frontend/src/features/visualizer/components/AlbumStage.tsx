import Vinyl from "@/features/visualizer/components/Vinyl";
import type { AlbumStage as AlbumStageModel } from "@/features/albums/services/albumStage";

export type AlbumStageProps = {
    /** View model from `albumStageFromAlbum` */
    stage: AlbumStageModel;
    /** Album title. Accessible name for this section. Not rendered as text. */
    title: string;
};

/**
 * Vynil block for one album.
 * 
 * Renders a centered `Vinyl` from the stage view-model. 
 * Does not size itself to viewport, paint gradient, or scroll snap.
 * `AlbumLayout` has all three.
 * 
 * Fills its parents up to 24rem.
 * 
 * @param stage - View-model from `albumStageFromAlbum`
 * @param title - Accessible name for this section. Not rendered as text.
 */

export default function AlbumStage({ stage, title }: AlbumStageProps) {
    return (
        <section
        aria-label={`${title} visual`}
        className="w-full max-w-[min(24rem,70dvh)]"
        >
            <Vinyl
                color={stage.color}
                albumArt={stage.albumArt}
            />
        </section>
    );
}