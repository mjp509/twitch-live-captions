// Draws the captions. Used by the overlay in OBS and by the preview on the captions page.
const TRIM_AT_LINES = 100;
const KEEP_LINES = 8;

export class CaptionBox {
  #lines = new Map(); // id -> { span, cut }
  #cleared = new Set(); // lines that were already cleared, so a late correction can't bring them back
  #timer;
  #hideAfter = 4;

  constructor(stage) {
    stage.classList.add("caption-stage");
    this.stage = stage;
    this.box = stage.appendChild(document.createElement("div"));
    this.box.className = "caption-box";
    this.window = this.box.appendChild(document.createElement("div"));
    this.text = this.window.appendChild(document.createElement("p"));
  }

  look({ size, lines, position, color, background, hideAfter }) {
    this.stage.dataset.position = position;
    this.stage.style.setProperty("--size", size);
    this.stage.style.setProperty("--lines", lines);
    this.stage.style.setProperty("--color", color);
    this.stage.style.setProperty("--background", `${background}%`);
    this.#hideAfter = hideAfter;
  }

  // Shows the latest version of a line: the text of one can change until it's finished.
  line({ id, text }) {
    if (this.#cleared.has(id)) return;
    let line = this.#lines.get(id);
    if (!line) {
      line = { span: this.text.appendChild(document.createElement("span")), cut: 0 };
      this.#lines.set(id, line);
    }
    line.span.textContent = text.slice(line.cut) + " ";
    this.#trim(id);
    this.box.classList.toggle("on", this.text.textContent.trim() !== "");
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.clear(), this.#hideAfter * 1000);
  }

  clear() {
    clearTimeout(this.#timer);
    this.box.classList.remove("on");
    this.#cleared = new Set(this.#lines.keys());
    this.#lines.clear();
    this.text.replaceChildren();
  }

  // Someone talking for minutes without a pause never triggers clear(), so drop text that has long
  // scrolled away. Cutting exactly at the start of a row keeps the visible rows from jumping.
  #trim(currentId) {
    const height = parseFloat(getComputedStyle(this.text).lineHeight);
    const { top, height: total } = this.text.getBoundingClientRect();
    if (!height || total < height * TRIM_AT_LINES) return;
    const cutAt = top + total - height * KEEP_LINES;
    const range = document.createRange();
    for (const [id, { span }] of this.#lines) {
      if (id === currentId) return;
      const node = span.firstChild;
      const rowTop = (i) => {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        return range.getBoundingClientRect().top;
      };
      let low = 0;
      let high = node.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (rowTop(middle) + height / 2 < cutAt) low = middle + 1;
        else high = middle;
      }
      if (low < node.length) {
        node.data = node.data.slice(low);
        this.#lines.get(id).cut += low;
        return;
      }
      span.remove();
      this.#lines.delete(id);
      this.#cleared.add(id);
    }
  }
}
