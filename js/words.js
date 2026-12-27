// Hides words before they reach the stream.

// Slurs that can get a channel banned, in case the speech-to-text mishears something as one.
// Stored in ROT13 so nobody has to read them here.
const SLURS = ["avttre", "avttref", "avttn", "avttnf", "avtn", "avtnf", "snttbg", "snttbgf", "snt", "sntf", "xvxr", "xvxrf", "genaal", "genaavrf", "ergneq", "ergneqf", "ergneqrq", "jrgonpx", "jrgonpxf"]
  .map((word) => word.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97)));

export const HIDDEN = "[__]";

const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Returns a function that swaps hidden words for [__]. Whole words only, so "class" is never touched.
export function wordHider(extra = []) {
  const words = [...SLURS, ...extra].map((word) => escape(word.trim()).replace(/\s+/g, "\\s+")).filter(Boolean);
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return (text) => text.replace(pattern, HIDDEN);
}
