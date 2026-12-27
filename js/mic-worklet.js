// Collects microphone audio into tenths of a second and hands it to the page.
registerProcessor("mic", class extends AudioWorkletProcessor {
  chunk = new Float32Array(sampleRate / 10);
  filled = 0;

  process([channels]) {
    if (!channels.length) return true;
    const length = channels[0].length;
    for (let i = 0; i < length; i++) {
      // Average the channels: some mics are only on the left or right one.
      let sample = 0;
      for (const channel of channels) sample += channel[i];
      this.chunk[this.filled++] = sample / channels.length;
      if (this.filled === this.chunk.length) {
        this.port.postMessage(this.chunk, [this.chunk.buffer]);
        this.chunk = new Float32Array(sampleRate / 10);
        this.filled = 0;
      }
    }
    return true;
  }
});
