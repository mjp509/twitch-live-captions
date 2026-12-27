// The captions page: listens to the mic, turns it into text and sends that to OBS.
import { CaptionBox } from "./caption-box.js";
import { ClosedCaptions } from "./closed-captions.js";
import { listMics, openMic, peak } from "./mic.js";
import { Obs } from "./obs.js";
import { loadSettings, lookOf, saveSettings, splitList } from "./settings.js";
import { wordHider } from "./words.js";

const $ = (id) => document.getElementById(id);
const settings = loadSettings();
const preview = new CaptionBox($("stage"));

function show(id, text, tone = "") {
  $(id).textContent = text;
  $(id).dataset.tone = tone;
}

// ---- Captions: every new piece of text goes to the preview, the overlay and the CC button ----

let hideWords = wordHider(splitList(settings.hide));
let last = {};
let sampleId = 0;
let sampleShown = false;

function caption({ id, text }) {
  text = hideWords(text);
  if (last.id === id && last.text === text) return;
  last = { id, text };
  const line = { id, text };
  const clear = sampleShown;
  sampleShown = false;
  if (clear) preview.clear();
  preview.line(line);
  if (!obs.connected) return;
  obs.toOverlay({ look: lookOf(settings), clear, line }).catch(() => {});
  if (settings.closedCaptions) closedCaption(line);
}

function sample({ inObs }) {
  const line = { id: `sample-${++sampleId}`, text: "This is how your captions will look to everyone watching your stream." };
  preview.clear();
  preview.line(line);
  if (inObs) obs.toOverlay({ look: lookOf(settings), clear: true, line }).catch(() => {});
  sampleShown = true;
  return line;
}

const closed = new ClosedCaptions();
let closedText = "";
let closedSent = "";
let closedWait;
let closedClear;

function closedCaption(line) {
  const text = closed.update(line);
  if (text === null) return;
  clearTimeout(closedClear);
  closedClear = setTimeout(() => {
    closed.clear();
    sendClosed("");
  }, settings.hideAfter * 1000);
  sendClosed(text);
}

// At most one a second, so the player has time to draw each one.
function sendClosed(text) {
  closedText = text;
  if (closedWait || closedText === closedSent) return;
  closedSent = closedText;
  obs.closedCaption(closedText).catch(() => {});
  closedWait = setTimeout(() => {
    closedWait = null;
    sendClosed(closedText);
  }, 1000);
}

// ---- OBS ----

const obs = new Obs({ state: obsState, event: obsEvent });

function obsState(state) {
  $("obs-actions").hidden = state !== "connected";
  if (state === "connected") {
    show("obs-status", "Connected to OBS", "good");
    paused = settings.muteWith !== "off"; // until OBS says the mic is live
    refreshMics();
    return;
  }
  $("add-note").textContent = "";
  paused = false;
  if (state === "connecting") show("obs-status", "Connecting…", "busy");
  if (state === "wrong-password") show("obs-status", "OBS says that password is wrong", "bad");
  if (state === "lost") {
    show("obs-status", "Can't reach OBS. Is it open, with the WebSocket server on? Still trying…", "bad");
  }
  if (state === "connecting" || state === "lost") explainPermission();
}

// Chrome asks before a website may talk to programs on your PC, and OBS can't be reached until that's allowed.
async function explainPermission() {
  if (location.hostname === "localhost") return; // not asked when you run this page yourself
  const permission = await navigator.permissions.query({ name: "loopback-network" }).catch(() => null);
  if (obs.connected) return;
  if (permission?.state === "prompt") $("obs-status").textContent += " If your browser asks to access other apps on this device, click Allow.";
  if (permission?.state === "denied") show("obs-status", "Your browser is blocking OBS. Click the icon to the left of the address bar, allow access to other apps on this device, then reload.", "bad");
}

// While the streamer is muted in OBS nobody can hear them, so nobody should be able to read them either.
let paused = false;
let muteCheck = 0;

async function refreshMics() {
  const mics = await obs.microphones().catch(() => []);
  const select = $("muteWith");
  select.replaceChildren(...mics.map((name) => new Option(name, name)), new Option("Nothing, never pause", "off"));
  select.value = settings.muteWith;
  if (select.selectedIndex < 0) select.selectedIndex = 0;
  select.disabled = false;
  refreshMute();
}

async function refreshMute() {
  const check = ++muteCheck;
  const name = $("muteWith").value;
  const live = name === "off" || (await obs.isLive(name).catch(() => !obs.connected));
  if (check !== muteCheck) return; // a newer check is on its way
  if (!live && !paused) finishLine();
  paused = !live;
  showRunning();
}

function obsEvent(type, data) {
  if (type === "InputMuteStateChanged" || type === "InputActiveStateChanged") {
    if (data.inputName === $("muteWith").value) refreshMute();
  } else if (["InputCreated", "InputRemoved", "InputNameChanged"].includes(type)) {
    refreshMics();
  }
}

$("obs-form").addEventListener("submit", (event) => {
  event.preventDefault();
  settings.password = $("password").value;
  settings.address = $("address").value.trim();
  saveSettings(settings);
  obs.connect(settings.address, settings.password);
});

$("add").addEventListener("click", async () => {
  try {
    const scene = await obs.addOverlay(new URL("overlay.html", location.href).href);
    $("add-note").textContent = `Added to "${scene}". For more scenes, switch to each one in OBS and click it again.`;
    // OBS doesn't say when the overlay has loaded, so repeat the test caption for a few seconds.
    const line = sample({ inObs: true });
    for (const wait of [1000, 2000, 3500]) {
      setTimeout(() => sampleShown && obs.toOverlay({ look: lookOf(settings), line }).catch(() => {}), wait);
    }
  } catch (error) {
    $("add-note").textContent = `OBS couldn't add it: ${error.message}`;
  }
});
$("test").addEventListener("click", () => sample({ inObs: true }));

// ---- Listening ----

let session = null; // what's running now: { mic, worker, ready, releaseLock, heard, startedAt, behind }
let waitingForMic = false;

const MIC_ERRORS = {
  NotAllowedError: "Your browser blocked the microphone. Click the icon to the left of the address bar and allow it.",
  NotFoundError: "Can't find a microphone. Is it plugged in?",
  OverconstrainedError: "Can't find that microphone. Is it plugged in?",
  NotReadableError: "Can't open the microphone. Another app may be using it.",
};

// Two tabs captioning at once would show everything twice.
function onlyTab() {
  return new Promise((resolve) => {
    navigator.locks.request("twitch-live-captions", { ifAvailable: true }, (lock) => {
      if (!lock) return resolve(null);
      return new Promise((release) => resolve(release));
    });
  });
}

async function start() {
  if (session) return;
  if (!window.crossOriginIsolated) return show("status", "Reload the page once more. If that doesn't help, use Chrome or Edge, not in a private window.", "bad");
  const current = (session = { ready: false, heard: false, behind: 0, startedAt: Date.now() });
  $("start").textContent = "Stop captions";
  show("status", "Opening your microphone…", "busy");
  try {
    current.releaseLock = await onlyTab();
    if (!current.releaseLock) throw new Error("Captions are already running in another tab.");
    const mic = await openMic(settings.mic, { audio: (samples) => hear(current, samples), lost: () => micLost(current) });
    if (session !== current) return mic.stop(); // stopped while the browser was asking
    current.mic = mic;
  } catch (error) {
    current.releaseLock?.();
    if (session === current) stop(MIC_ERRORS[error.name] ?? error.message, "bad");
    return;
  }
  waitingForMic = false;
  settings.running = true;
  saveSettings(settings);
  fillMics();
  show("status", "Loading the speech to text…", "busy");
  const worker = (current.worker = new Worker(new URL("listen-worker.js", import.meta.url), { type: "module" }));
  worker.onerror = () => session === current && stop("The speech to text couldn't start. Reload the page and try again.", "bad");
  worker.onmessage = ({ data }) => {
    if (session !== current) return;
    if (data.progress !== undefined && !current.ready) {
      show("status", `Getting the speech to text ready… ${Math.round(data.progress * 100)}% (it's only downloaded once)`, "busy");
    }
    if (data.ready) {
      current.ready = true;
      current.startedAt = Date.now();
      showRunning();
    }
    if (data.line) caption(data.line);
    if (data.behind !== undefined) current.behind = data.behind;
    if (data.error) {
      console.error(data.error);
      const wasFine = current.ready && Date.now() - current.startedAt > 60_000;
      stop(current.ready ? `The speech to text stopped: ${data.error}` : "Couldn't load the speech to text. Check your internet connection and try again.", "bad");
      if (wasFine) start(); // don't leave viewers without captions over a hiccup
    }
  };
  worker.postMessage({ load: { model: settings.model, names: splitList(settings.names) } });
  navigator.storage?.persist?.(); // asks the browser not to throw the download away
}

function stop(message = "Captions are off", tone = "") {
  session?.mic?.stop();
  session?.worker?.terminate();
  session?.releaseLock?.();
  session = null;
  $("start").textContent = "Start captions";
  $("level").style.setProperty("--level", 0);
  show("status", message, tone);
}

function hear(current, samples) {
  if (session !== current) return;
  const level = peak(samples);
  if (level > 0.01) current.heard = true;
  $("level").style.setProperty("--level", Math.min(1, Math.sqrt(level)));
  if (!current.ready) return;
  showRunning();
  if (!paused) current.worker.postMessage({ audio: samples, at: Date.now() }, [samples.buffer]);
}

// A moment of silence, so words from just before muting are finished instead of waiting for the unmute.
function finishLine() {
  if (session?.ready) session.worker.postMessage({ audio: new Float32Array(16000), at: Date.now() });
}

function micLost(current) {
  if (session !== current) return;
  waitingForMic = true;
  stop("Your microphone was unplugged. Captions start again when it's back.", "bad");
}

function showRunning() {
  if (!session?.ready) return;
  if (paused) return show("status", "Paused: your mic is muted in OBS, or not in this scene", "busy");
  if (!session.heard && Date.now() - session.startedAt > 10_000) return show("status", "Captions are on, but this mic is silent. Is it the right one?", "busy");
  if (session.behind > 3000) return show("status", "Your PC can't keep up. Try the lighter speech to text.", "bad");
  show("status", obs.connected ? "Captions are on" : "Captions are on, but only here: connect OBS in step 1", obs.connected ? "good" : "busy");
}

$("start").addEventListener("click", () => {
  waitingForMic = false;
  if (!session) return start();
  settings.running = false;
  saveSettings(settings);
  stop();
});

async function fillMics() {
  const mics = await listMics().catch(() => []);
  $("mic").replaceChildren(new Option("Your default microphone", ""), ...mics.map((m, i) => new Option(m.label || `Microphone ${i + 1}`, m.deviceId)));
  $("mic").value = settings.mic;
  if ($("mic").selectedIndex < 0) $("mic").selectedIndex = 0;
}
navigator.mediaDevices?.addEventListener("devicechange", () => {
  fillMics();
  if (waitingForMic) start();
});

window.addEventListener("beforeunload", (event) => session && event.preventDefault());

// ---- Settings ----

const LOOKS = ["size", "lines", "hideAfter", "position", "color", "background"];

function readField(id) {
  const value = $(id).type === "checkbox" ? $(id).checked : $(id).value;
  settings[id] = typeof settings[id] === "number" ? Number(value) : value;
}

for (const id of [...LOOKS, "mic", "model", "names", "hide", "closedCaptions", "address"]) {
  if ($(id).type === "checkbox") $(id).checked = settings[id];
  else if (id !== "mic") $(id).value = settings[id];
}
$("password").value = settings.password;
$("background-value").value = `${settings.background}%`;
preview.look(lookOf(settings));

for (const id of LOOKS) {
  $(id).addEventListener("input", () => {
    readField(id);
    saveSettings(settings);
    $("background-value").value = `${settings.background}%`;
    preview.look(lookOf(settings));
    if (obs.connected) obs.toOverlay({ look: lookOf(settings) }).catch(() => {});
    if (!last.id || sampleShown || !session) sample({ inObs: false });
  });
}
for (const id of ["mic", "model"]) {
  $(id).addEventListener("change", () => {
    readField(id);
    saveSettings(settings);
    if (!session) return;
    stop();
    start();
  });
}
$("names").addEventListener("change", () => {
  readField("names");
  saveSettings(settings);
  if (session?.ready) session.worker.postMessage({ names: splitList(settings.names) });
});
$("hide").addEventListener("input", () => {
  readField("hide");
  saveSettings(settings);
  hideWords = wordHider(splitList(settings.hide));
});
$("closedCaptions").addEventListener("change", () => {
  readField("closedCaptions");
  saveSettings(settings);
});
$("muteWith").addEventListener("change", () => {
  readField("muteWith");
  saveSettings(settings);
  refreshMute();
});

// ---- Opening the page ----

// See sw.js: the speech engine needs headers that only arrive once the service worker is running.
async function isolate() {
  if (window.crossOriginIsolated || !navigator.serviceWorker) return true;
  const registration = await navigator.serviceWorker.register("sw.js").catch(() => null);
  if (!registration) return true; // not possible here: start() explains
  if (!registration.active) await Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(resolve, 5000))]);
  // Reload once. A time and not just "tried", because browsers can bring back session storage that was cleared.
  if (Date.now() - Number(sessionStorage.getItem("reloaded")) < 10_000) return true;
  sessionStorage.setItem("reloaded", Date.now());
  location.reload();
  return false;
}

if (await isolate()) {
  await fillMics();
  if (settings.password) obs.connect(settings.address, settings.password);
  const permission = await navigator.permissions?.query({ name: "microphone" }).catch(() => null);
  if (settings.running && permission?.state === "granted") start();
}
