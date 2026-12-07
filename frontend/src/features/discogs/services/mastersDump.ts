/**
 * Parser for the Discogs masters data dump (CC0), one `<master id="…">…</master>`
 * element per master. Only id, genres and styles are read.
 */

export interface DumpMaster {
  id: number;
  genres: string[];
  styles: string[];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    if (entity[0] !== "#") return ENTITIES[entity.toLowerCase()];
    return String.fromCodePoint(entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
  });
}

const listOf = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, "g"))].map((match) => decode(match[1]).trim()).filter(Boolean);

/** One master element, or null when it has no id. */
export function parseMaster(xml: string): DumpMaster | null {
  const id = xml.match(/<master id="(\d+)"/)?.[1];
  if (!id) return null;
  // Genres and styles sit before <videos>, whose free-text descriptions could contain anything.
  const head = xml.split("<videos>")[0];
  return { id: Number(id), genres: listOf(head, "genre"), styles: listOf(head, "style") };
}

/** Masters from a stream of dump text, in order. Chunks may split an element anywhere. */
export async function* readMasters(chunks: AsyncIterable<string>): AsyncGenerator<DumpMaster> {
  let buffer = "";
  for await (const chunk of chunks) {
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf("</master>")) !== -1) {
      const master = parseMaster(buffer.slice(0, end));
      if (master) yield master;
      buffer = buffer.slice(end + "</master>".length);
    }
  }
}
