import type { ReactNode } from "react";

export type AlbumLayoutProps = {
    background: string;
    stage: ReactNode;
    details: ReactNode;
}

/**
 * Page shell for one album.
 * 
 * Gradient, scroll container, snap, and section sizing.
 * Vinyl fills first screen, details snap in below.
 * Layout changes made in only this file.
 */

export default function AlbumLayout({ background, stage, details }: AlbumLayoutProps) {
    return (
        <main className="h-dvh snap-y snap-mandatory overflow-y-auto" style={{ background }}>
            <div className="flex h-dvh snap-start snap-always items-center justify-center overflow-hidden px-8">
                {stage}
            </div>
            <div className="min-h-dvh snap-start bg-background px-6 pt-20 pb-16">
                {details}
            </div>
        </main>
    );
}