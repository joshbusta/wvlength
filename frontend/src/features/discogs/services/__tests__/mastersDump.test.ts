/**
 * mastersDump — Discogs masters dump parsing.
 *
 * Proves genres and styles are read (entities decoded), video descriptions are
 * ignored, and elements split across stream chunks are reassembled.
 */
import { describe, it, expect } from "vitest";
import { parseMaster, readMasters } from "../mastersDump";

const MASTER =
  '<master id="8883"><main_release>1</main_release><genres><genre>Funk / Soul</genre><genre>Folk, World, &amp; Country</genre></genres>' +
  "<styles><style>Disco</style></styles><title>Thriller</title><videos><video><description>&lt;genre&gt;Fake&lt;/genre&gt; <genre>Fake</genre></description></video></videos></master>";

async function* chunks(...parts: string[]) {
  yield* parts;
}

describe("mastersDump", () => {
  it("reads id, genres and styles, decoding entities and ignoring video text", () => {
    expect(parseMaster(MASTER)).toEqual({ id: 8883, genres: ["Funk / Soul", "Folk, World, & Country"], styles: ["Disco"] });
  });

  it("returns empty lists for a master without genres or styles", () => {
    expect(parseMaster('<master id="5"><title>x</title>')).toEqual({ id: 5, genres: [], styles: [] });
  });

  it("reassembles masters split across chunks", async () => {
    const text = `<masters>\n${MASTER}\n${MASTER.replace("8883", "42")}</masters>`;
    const cut = [7, text.indexOf("Disco") + 2, text.indexOf("</master>") + 3];
    const parts = [text.slice(0, cut[0]), text.slice(cut[0], cut[1]), text.slice(cut[1], cut[2]), text.slice(cut[2])];

    const ids = [];
    for await (const master of readMasters(chunks(...parts))) ids.push(master.id);

    expect(ids).toEqual([8883, 42]);
  });
});
