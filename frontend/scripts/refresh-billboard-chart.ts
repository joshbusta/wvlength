/**
 * Replace the homepage Billboard set locally.
 * 
 * Usage (cwd must be frontend/)
 *  npm run chart:refresh
 * 
 * Reads frontend/.env.local. Requires DATABASE_URL, PARSE_API_KEY,
 * PARSE_SCRAPER_ID, and the R2_* varaibles. Does not use CRON_SECRET.
 * 
 * Writes the BillboardAlbum and may upload album art. Exit 0 means the
 * function returned; confirm the log line "Replaced homepage set".
 */
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local")});
if (!process.env.DATABASE_URL) {
    config({ path: resolve(process.cwd(), ".env") });
}

async function main() {
    const { refreshBillboardChart } = await import("../src/features/albums/services/refreshBillboardChart");
    const { prisma } = await import("../src/shared/lib/db");

    try {
        await refreshBillboardChart();
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});