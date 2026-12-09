/**
 * Splits a document into overlapping chunks for search.
 *
 * Paragraphs are kept whole where possible; a paragraph longer than the target is split on
 * sentence boundaries, and a sentence longer than the target is cut hard. Consecutive chunks
 * share a short overlap so an answer that spans a boundary is still found.
 */
export type ChunkOptions = {
  /** Target chunk length in characters. */
  size?: number;
  /** Characters repeated from the end of the previous chunk. */
  overlap?: number;
};

const DEFAULT_SIZE = 900;
const DEFAULT_OVERLAP = 150;

/** Normalises whitespace: unifies line endings, trims lines, collapses blank-line runs. */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t\f\v ]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitLong(piece: string, size: number): string[] {
  if (piece.length <= size) return [piece];
  const sentences = piece.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [piece];
  const out: string[] = [];
  let current = "";
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (sentence.length > size) {
      if (current) out.push(current);
      current = "";
      for (let i = 0; i < sentence.length; i += size) out.push(sentence.slice(i, i + size));
      continue;
    }
    const joined = current ? `${current} ${sentence}` : sentence;
    if (joined.length > size) {
      out.push(current);
      current = sentence;
    } else {
      current = joined;
    }
  }
  if (current) out.push(current);
  return out;
}

/** Tail of a chunk used as overlap, starting at a word boundary. */
function tail(text: string, overlap: number): string {
  if (overlap <= 0 || text.length <= overlap) return overlap > 0 ? text : "";
  const cut = text.slice(text.length - overlap);
  const space = cut.indexOf(" ");
  return space === -1 ? cut : cut.slice(space + 1);
}

export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const size = options.size ?? DEFAULT_SIZE;
  const overlap = Math.min(options.overlap ?? DEFAULT_OVERLAP, Math.floor(size / 2));
  const clean = normalizeText(text);
  if (!clean) return [];

  const pieces = clean
    .split(/\n\n+/)
    // Short paragraphs keep their line breaks (lists stay lists); long ones are re-flowed.
    .flatMap((paragraph) =>
      paragraph.length <= size - overlap
        ? [paragraph]
        : splitLong(paragraph.replace(/\n/g, " "), size - overlap),
    );

  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    const joined = current ? `${current}\n\n${piece}` : piece;
    if (joined.length <= size) {
      current = joined;
      continue;
    }
    chunks.push(current);
    const carry = tail(current, overlap);
    current = carry ? `${carry}\n\n${piece}` : piece;
    if (current.length > size) current = piece;
  }
  if (current) chunks.push(current);
  return chunks;
}
