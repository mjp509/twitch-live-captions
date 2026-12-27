// The browser source in OBS. It only draws what the captions page sends, so it has no settings of its own.
import { CaptionBox } from "./caption-box.js";
import { CAPTION_EVENT } from "./obs.js";
import { DEFAULTS, lookOf } from "./settings.js";

const box = new CaptionBox(document.getElementById("stage"));
box.look(lookOf(DEFAULTS));
document.getElementById("hint").hidden = Boolean(window.obsstudio);

window.addEventListener(CAPTION_EVENT, ({ detail }) => {
  if (detail.look) box.look(detail.look);
  if (detail.clear) box.clear();
  if (detail.line) box.line(detail.line);
});
