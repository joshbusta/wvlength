export function PageLoading () {
    return (
        <main className="min-h-screen px-6 pt-20 pb-16">
            <div className="h-8 w-48 animate-pulse rounded bg-neutral-700" />
            <div className="mt-6 flex flex-col gap-4 md:flex-row">
                <div className="h-64 w-64 shrink-0 animate-pulse rounded bg-neutral-800" />
                <div className="flex-1 space-y-3">
                    <div className="h-6 w-3/4 max-w-md animate-pulse rounded bg-neutral-700" />
                    <div className="h-4 w-1/2 max-w-sm animate-pulse rounded bg-neutral-800" />
                    <div className="h-4 w-2/3 max-w-sm animate pulse rounded bg-neutral-800" />
                </div>
            </div>
        </main>
    );
}