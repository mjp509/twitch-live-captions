// A small client for the WebSocket server built into OBS (28 and newer).
// Protocol: https://github.com/obsproject/obs-websocket/blob/master/docs/generated/protocol.md
const INPUT_EVENTS = 1 << 3; // mute buttons, inputs added, removed and renamed
const INPUT_ACTIVE_EVENTS = 1 << 17; // inputs going on and off the live scene
const WRONG_PASSWORD = 4009;
const RETRY_AFTER = 5000;
const MIC_KINDS = /^(wasapi_input_capture|coreaudio_input_capture|pulse_input_capture|alsa_input_capture)/;

export const CAPTION_EVENT = "twitch-live-captions";
export const SOURCE_NAME = "Live captions";

export async function authentication(password, { salt, challenge }) {
  const hash = async (text) => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
  };
  return hash((await hash(password + salt)) + challenge);
}

export class Obs {
  #socket;
  #requests = new Map();
  #nextId = 0;
  #retry;
  #on;
  connected = false;

  // on: { state(state), event(type, data) }. state is "connecting", "connected", "wrong-password" or "lost".
  constructor(on) {
    this.#on = on;
  }

  // Keeps trying until it gets through, so OBS can be opened after this page.
  connect(address, password) {
    this.disconnect();
    this.#on.state("connecting");
    this.#open(address, password);
  }

  disconnect() {
    clearTimeout(this.#retry);
    const socket = this.#socket;
    this.#socket = null; // tells the close handler this was on purpose
    socket?.close();
    this.#dropRequests();
  }

  #open(address, password) {
    let socket;
    try {
      socket = new WebSocket(`ws://${address}`);
    } catch {
      this.#on.state("lost");
      return; // not a valid address, so there's no point retrying
    }
    this.#socket = socket;
    socket.onmessage = async ({ data }) => {
      const { op, d } = JSON.parse(data);
      if (op === 0) {
        const identify = { rpcVersion: 1, eventSubscriptions: INPUT_EVENTS | INPUT_ACTIVE_EVENTS };
        if (d.authentication) identify.authentication = await authentication(password, d.authentication);
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 1, d: identify }));
      } else if (socket !== this.#socket) {
        // a newer connection took over
      } else if (op === 2) {
        this.connected = true;
        this.#on.state("connected");
      } else if (op === 5) {
        this.#on.event(d.eventType, d.eventData);
      } else if (op === 7) {
        const request = this.#requests.get(d.requestId);
        this.#requests.delete(d.requestId);
        if (d.requestStatus.result) request?.resolve(d.responseData ?? {});
        else request?.reject(Object.assign(new Error(d.requestStatus.comment || `OBS error ${d.requestStatus.code}`), { code: d.requestStatus.code }));
      }
    };
    socket.onclose = ({ code }) => {
      if (socket !== this.#socket) return;
      this.#dropRequests();
      if (code === WRONG_PASSWORD) return this.#on.state("wrong-password");
      this.#on.state("lost");
      this.#retry = setTimeout(() => this.#open(address, password), RETRY_AFTER);
    };
  }

  #dropRequests() {
    this.connected = false;
    for (const { reject } of this.#requests.values()) reject(new Error("Lost the connection to OBS"));
    this.#requests.clear();
  }

  call(requestType, requestData = {}) {
    if (!this.connected) return Promise.reject(new Error("Not connected to OBS"));
    return new Promise((resolve, reject) => {
      const requestId = String(++this.#nextId);
      this.#requests.set(requestId, { resolve, reject });
      this.#socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    });
  }

  // Hands a message to the overlay. OBS passes it to every browser source as a DOM event.
  async toOverlay(message) {
    await this.call("CallVendorRequest", {
      vendorName: "obs-browser",
      requestType: "emit_event",
      requestData: { event_name: CAPTION_EVENT, event_data: message },
    });
  }

  // Closed captions only exist while streaming, so OBS refuses them the rest of the time.
  async closedCaption(captionText) {
    const OUTPUT_NOT_RUNNING = 501;
    try {
      await this.call("SendStreamCaption", { captionText });
    } catch (error) {
      if (error.code !== OUTPUT_NOT_RUNNING) throw error;
    }
  }

  // Puts the overlay in the scene that's live now, covering the whole picture. Returns the scene's name.
  async addOverlay(url) {
    const { currentProgramSceneName: sceneName } = await this.call("GetCurrentProgramScene");
    const { inputs } = await this.call("GetInputList", { inputKind: "browser_source" });
    if (!inputs.some((input) => input.inputName === SOURCE_NAME)) {
      const { baseWidth: width, baseHeight: height } = await this.call("GetVideoSettings");
      await this.call("CreateInput", { sceneName, inputName: SOURCE_NAME, inputKind: "browser_source", inputSettings: { url, width, height } });
      return sceneName;
    }
    await this.call("SetInputSettings", { inputName: SOURCE_NAME, inputSettings: { url } });
    const found = await this.call("GetSceneItemId", { sceneName, sourceName: SOURCE_NAME }).catch(() => null);
    if (found) await this.call("SetSceneItemEnabled", { sceneName, sceneItemId: found.sceneItemId, sceneItemEnabled: true });
    else await this.call("CreateSceneItem", { sceneName, sourceName: SOURCE_NAME });
    return sceneName;
  }

  // The microphones set up in OBS, the main one first.
  async microphones() {
    const [{ inputs }, special] = await Promise.all([this.call("GetInputList"), this.call("GetSpecialInputs")]);
    const main = [special.mic1, special.mic2, special.mic3, special.mic4].filter(Boolean);
    const rest = inputs.filter((input) => MIC_KINDS.test(input.inputKind)).map((input) => input.inputName);
    return [...new Set([...main, ...rest])];
  }

  // Whether viewers can hear this microphone right now: not muted, and part of the live scene.
  async isLive(inputName) {
    const [{ inputMuted }, { videoActive }] = await Promise.all([
      this.call("GetInputMute", { inputName }),
      this.call("GetSourceActive", { sourceName: inputName }),
    ]);
    return !inputMuted && videoActive;
  }
}
