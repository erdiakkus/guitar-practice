// Audio worklet: collects microphone samples into 1024-sample batches and posts
// each batch with the context frame index of its first sample (the timing reference).
const BATCH = 1024;

class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(BATCH);
    this.n = 0;
    this.start = 0;
  }

  flush() {
    this.port.postMessage({ frame: this.start, samples: this.buf.subarray(0, this.n) }, [this.buf.buffer]);
    this.buf = new Float32Array(BATCH);
    this.n = 0;
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    let off = 0;
    while (off < ch.length) {
      if (this.n === 0) this.start = currentFrame + off;
      const take = Math.min(ch.length - off, BATCH - this.n);
      this.buf.set(ch.subarray(off, off + take), this.n);
      this.n += take; off += take;
      if (this.n === BATCH) this.flush();
    }
    return true;
  }
}

registerProcessor('capture', Capture);
