// Turns audio into text, off the page's main thread.
// In: { load: { model, names } }, { audio, at }, { names }. Out: { progress }, { ready }, { line }, { behind }, { error }.
import { ModelArch } from "../vendor/moonshine/enums.js";
import { Transcriber } from "../vendor/moonshine/transcriber.js";
import { SAMPLE_RATE } from "./mic.js";

const MODELS = { small: ModelArch.SmallStreaming, tiny: ModelArch.TinyStreaming };
const UPDATE_EVERY = 0.5; // seconds
const FRESH_START_AFTER = 200; // lines

let transcriber;
let stream;
let open = new Set(); // lines still being spoken
let finished = 0;

function startStream() {
  stream?.close();
  open = new Set();
  finished = 0;
  stream = transcriber.createStream({ updateInterval: UPDATE_EVERY });
  const send = ({ line }) => line.text.trim() && postMessage({ line: { id: line.id, text: line.text.trim(), done: line.isComplete } });
  stream.addListener({
    onLineStarted(event) { open.add(event.line.id); send(event); },
    onLineTextChanged: send,
    onLineCompleted(event) { open.delete(event.line.id); finished++; send(event); },
    onError: ({ error }) => postMessage({ error: error.message }),
  });
  stream.start();
}

const handlers = {
  async load({ model, names }) {
    transcriber = await Transcriber.load({
      language: "en",
      modelArch: MODELS[model],
      moduleOptions: { locateFile: (path) => new URL(`../vendor/moonshine/${path}`, import.meta.url).href },
      onProgress: (loaded, total) => postMessage({ progress: total ? loaded / total : 0 }),
    });
    transcriber.setKeyterms(names);
    startStream();
    postMessage({ ready: true });
  },
  names: (names) => transcriber?.setKeyterms(names),
  audio(audio, { at }) {
    if (!stream) return;
    stream.addAudio(audio, SAMPLE_RATE);
    stream.transcribe(); // only does any work once there's half a second of new audio
    postMessage({ behind: Date.now() - at });
    // A stream keeps every line it ever heard, so start a new one between sentences now and then.
    if (finished >= FRESH_START_AFTER && !open.size) startStream();
  },
};

onmessage = async ({ data }) => {
  try {
    for (const key of Object.keys(handlers)) if (key in data) await handlers[key](data[key], data);
  } catch (error) {
    postMessage({ error: error.message });
  }
};
