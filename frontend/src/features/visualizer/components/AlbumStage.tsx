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
 * `h-dvh` is the visible viewport.
 * 
 * `overflow-hidden` clips the 284px layout box on narrow screens;
 * `scale-75` is the painted size there.
 * The fixed site header stays above this section `(z-50)`.
 * 
 * @params stage - View-model from `albumStageFromAlbum`
 * @param title - Accessible name for this section. Not rendered as text.
 */

export default function AlbumStage({ stage, title }: AlbumStageProps) {
    return (
        <section
        aria-label={`${title} visual`}
        className="flex items-center justify-center"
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