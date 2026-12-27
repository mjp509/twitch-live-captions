// Turns the live transcript into closed captions: the ones viewers switch on with the player's CC button.
// Those are CEA-608, an old TV format: 32 characters a row, and OBS takes at most 128 bytes at a time.
const COLUMNS = 32;
const ROWS = 3;
const MAX_BYTES = 128;
const MAX_KEPT_ROWS = 40;

const PLAIN = { "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-", "\u2026": "..." };
const plain = (text) => text.replace(/[\u2018\u2019\u201c\u201d\u2013\u2014\u2026]/g, (c) => PLAIN[c]);

export function wrap(text, columns = COLUMNS) {
  const rows = [];
  let row = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > columns) { // longer than a whole row: has to be cut
      if (row) rows.push(row);
      rows.push(word.slice(0, columns));
      word = word.slice(columns);
      row = "";
    }
    if (row && row.length + 1 + word.length > columns) {
      rows.push(row);
      row = word;
    } else {
      row = row ? `${row} ${word}` : word;
    }
  }
  if (row) rows.push(row);
  return rows;
}

const bytes = (text) => new TextEncoder().encode(text).length;

export class ClosedCaptions {
  #lines = new Map(); // id -> text, in the order they were spoken
  #cleared = new Set(); // so a late correction can't bring back a line that was cleared

  // Takes the latest version of a line and returns the text to show now, or null if nothing changes.
  update({ id, text }) {
    if (this.#cleared.has(id)) return null;
    this.#lines.set(id, plain(text));
    let rows = this.#rows();
    if (rows.length > MAX_KEPT_ROWS) { // talking for minutes without a pause: forget the oldest lines
      for (const old of [...this.#lines.keys()].slice(0, -1)) {
        this.#lines.delete(old);
        this.#cleared.add(old);
        rows = this.#rows();
        if (rows.length <= MAX_KEPT_ROWS / 2) break;
      }
    }
    let shown = rows.slice(-ROWS);
    while (shown.length > 1 && bytes(shown.join("\n")) > MAX_BYTES) shown = shown.slice(1);
    return shown.join("\n");
  }

  clear() {
    this.#cleared = new Set(this.#lines.keys());
    this.#lines.clear();
  }

  #rows() {
    return wrap([...this.#lines.values()].join(" "));
  }
}
