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