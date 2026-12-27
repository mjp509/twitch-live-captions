// Opens the microphone and delivers it as 16 kHz mono, which is what the speech model expects.
export const SAMPLE_RATE = 16000;

// on: { audio(samples), lost() }. Returns { label, stop }.
export async function openMic(deviceId, on) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      noiseSuppression: true, // helps with game sound and keyboards
      echoCancellation: false, // can make Windows turn other apps down
      autoGainControl: false, // can move the mic's volume slider, which OBS would hear
    },
  });
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  const stop = () => {
    for (const track of stream.getTracks()) track.stop();
    context.close();
  };
  try {
    await context.audioWorklet.addModule(new URL("mic-worklet.js", import.meta.url));
    const node = new AudioWorkletNode(context, "mic", { numberOfOutputs: 1 });
    node.port.onmessage = ({ data }) => on.audio(data);
    context.createMediaStreamSource(stream).connect(node).connect(context.destination); // stays silent, but keeps it running
    await context.resume();
  } catch (error) {
    stop();
    throw error;
  }
  const [track] = stream.getAudioTracks();
  track.addEventListener("ended", on.lost); // unplugged; doesn't fire when we stop it ourselves
  return { label: track.label, stop };
}

// Names are only available once the browser has permission to use a mic.
export async function listMics() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications");
}

export const peak = (samples) => samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
