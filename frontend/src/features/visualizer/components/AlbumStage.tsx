import Vinyl from "@/features/visualizer/components/Vinyl";
import type { AlbumStage as AlbumStageModel } from "@/features/albums/services/albumStage";

export type AlbumStageProps = {
    /** View model from `albumStageFromAlbum` */
    stage: AlbumStageModel;
    /** Album title. Accessible name for this section. Not rendered as text. */
    title: string;
};

/**
 * Full-viewport stage for one album.
 * 
 * Paints `stage.background` and a centered `Vinyl`.
 * Does not fetch Discogs or R2, does not scroll-sync like homepage.
 * `h-dvh` is the visible viewport.
 * 
 * `overflow-hidden` clips the 284px layout box on narrow screens;
 * `scale-75` is the painted size there.
 * The fixed site header stays above this section `(z-50)`.
 */

export default function AlbumStage({ stage, title }: AlbumStageProps) {
    return (
        <section
        aria-label={`${title} visual`}
        className="flex h-dvh items-center justify-center overflow-hidden"
        style={{ background: stage.background }}
        >
            <Vinyl
                size={384}
                color={stage.color}
                albumArt={stage.albumArt}
                className="origin-center scale-75 md:scale-100"
            />
        </section>
    );
}