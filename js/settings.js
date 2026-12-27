// Settings live in this browser only. The overlay gets the ones it needs from the captions page.
const SAVED = "twitch-live-captions";

export const DEFAULTS = {
  address: "127.0.0.1:4455", // OBS's WebSocket server
  password: "",
  mic: "", // empty = the browser's default microphone
  muteWith: "auto", // the OBS audio source whose mute button pauses captions, "auto" or "off"
  model: "small", // "small" or "tiny"
  names: "", // names and words to listen for
  hide: "", // words that never show
  closedCaptions: true, // also send captions for the player's CC button
  running: false, // captions were on when the page was last open
  size: 5.5, // text height, as a percentage of the video's height
  lines: 2,
  position: "bottom", // "bottom" or "top"
  color: "#ffffff",
  background: 80, // percent
  hideAfter: 4, // seconds without speech before the captions clear
};

const LOOK = ["size", "lines", "position", "color", "background", "hideAfter"];
export const lookOf = (settings) => Object.fromEntries(LOOK.map((key) => [key, settings[key]]));

export function parseSettings(json) {
  let saved;
  try { saved = JSON.parse(json); } catch { /* nothing saved, or damaged */ }
  const settings = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) {
    if (typeof saved?.[key] === typeof DEFAULTS[key]) settings[key] = saved[key];
  }
  return settings;
}

export function loadSettings() {
  try { return parseSettings(localStorage.getItem(SAVED)); } catch { return { ...DEFAULTS }; }
}

export function saveSettings(settings) {
  try { localStorage.setItem(SAVED, JSON.stringify(settings)); } catch { /* storage blocked: just don't remember */ }
}

export const splitList = (text) => text.split(",").map((word) => word.trim()).filter(Boolean);
