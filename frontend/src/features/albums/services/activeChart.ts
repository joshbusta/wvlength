import "server-only";
import { billboardChart } from "./billboard";

/**
 * The chart the homepage shows. Switch to `listenBrainzChart` if parse.bot
 * breaks or before the app is commercial (Billboard data is non-commercial).
 */
export const activeChart = billboardChart;
