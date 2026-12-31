/**
 * Opt-in Microphone Downsampler AudioWorkletProcessor for brainage-web.
 *
 * Captures mono Float32 microphone audio at AudioContext.sampleRate and
 * delivers Nintendo DS ASR PCM (11,025 Hz signed 16-bit).
 *
 * Two paths:
 *  - When the capture AudioContext already runs at the ASR rate, samples pass
 *    straight through (the browser's own anti-aliased resampler did the work).
 *  - When the browser ignores the requested sample rate (common fallback on
 *    mobile Safari), a windowed-sinc FIR low-pass plus linear interpolation
 *    resamples inside the worklet. A naive sample-picker aliases speech and
 *    makes the DS ASR classify everything as silence, so the low-pass is
 *    mandatory.
 */

const BATCH_SAMPLES = 256;
const FIR_TAPS = 63;

class BrainAgeMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 11025;
    this.ratio = sampleRate / this.targetRate;
    this.passthrough = Math.abs(this.ratio - 1) < 0.01;
    this.batch = new Int16Array(BATCH_SAMPLES);
    this.batchLen = 0;
    this.peak = 0;

    // Streaming state for the fallback path.
    this.fir = null;
    this.hist = new Float32Array(FIR_TAPS);
    this.histPos = 0;
    this.filtered = new Float32Array(1024);
    this.filteredLen = 0; // valid samples are [base, base + filteredLen)
    this.base = 0; // global input index of filtered[0]
    this.totalIn = 0;
    this.nextT = 0; // fractional global input time of next output sample

    this.designFir();
    this.port.onmessage = (ev) => {
      const msg = ev.data;
      if (msg && msg.type === "rate" && msg.value >= 4000 && msg.value <= 24000) {
        this.targetRate = msg.value;
        this.ratio = sampleRate / this.targetRate;
        this.passthrough = Math.abs(this.ratio - 1) < 0.01;
        this.resetResampler();
      }
    };
  }

  resetResampler() {
    this.hist = new Float32Array(FIR_TAPS);
    this.histPos = 0;
    this.filtered = new Float32Array(1024);
    this.filteredLen = 0;
    this.base = 0;
    this.totalIn = 0;
    this.nextT = 0;
    this.designFir();
  }

  designFir() {
    if (this.passthrough) {
      this.fir = null;
      return;
    }
    const n = FIR_TAPS;
    const fc = Math.min(0.45 * this.targetRate, 0.45 * sampleRate) / sampleRate;
    const mid = (n - 1) / 2;
    const fir = new Float32Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = i - mid;
      // sinc(2 fc x), with the removable singularity at x = 0.
      let s;
      if (Math.abs(x) < 1e-9) {
        s = 2 * fc;
      } else {
        s = Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
      }
      // Hamming window.
      const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));
      fir[i] = s * w;
      sum += fir[i];
    }
    if (Math.abs(sum) > 1e-9) {
      for (let i = 0; i < n; i++) fir[i] /= sum;
    }
    this.fir = fir;
  }

  emitSample(v) {
    const absV = Math.abs(v);
    if (absV > this.peak) this.peak = absV;
    const clamped = Math.max(-1, Math.min(1, v));
    this.batch[this.batchLen++] = Math.round(clamped * 32767);
    if (this.batchLen >= BATCH_SAMPLES) {
      const out = this.batch;
      const level = this.peak;
      this.batch = new Int16Array(BATCH_SAMPLES);
      this.batchLen = 0;
      this.peak = 0;
      this.port.postMessage({ type: "pcm", samples: out, level }, [out.buffer]);
    }
  }

  appendFiltered(v) {
    if (this.filteredLen >= this.filtered.length) {
      const next = new Float32Array(this.filtered.length * 2);
      next.set(this.filtered.subarray(0, this.filteredLen));
      this.filtered = next;
    }
    this.filtered[this.filteredLen++] = v;
  }

  processFallback(ch) {
    const fir = this.fir;
    const n = FIR_TAPS;
    const hist = this.hist;
    let hp = this.histPos;

    for (let i = 0; i < ch.length; i++) {
      hist[hp] = ch[i];
      hp = (hp + 1) % n;
      // Dot product newest-to-oldest against symmetric FIR.
      let acc = 0;
      let idx = hp - 1;
      if (idx < 0) idx += n;
      for (let k = 0; k < n; k++) {
        acc += hist[idx] * fir[k];
        idx--;
        if (idx < 0) idx = n - 1;
      }
      this.appendFiltered(acc);
      this.totalIn++;
    }
    this.histPos = hp;

    const ratio = this.ratio;
    // Keep one sample beyond the interpolation point available.
    while (this.nextT < this.base + this.filteredLen - 1) {
      const rel = this.nextT - this.base;
      const i0 = Math.floor(rel);
      const frac = rel - i0;
      const a = this.filtered[i0];
      const b = this.filtered[i0 + 1];
      this.emitSample(a + (b - a) * frac);
      this.nextT += ratio;
    }

    // Drop history that can no longer be referenced by nextT (preserve index 0).
    const needed = Math.floor(this.nextT - this.base) - 1;
    if (needed > 0) {
      const drop = Math.min(needed, this.filteredLen - 1);
      if (drop > 0) {
        this.filtered.copyWithin(0, drop, this.filteredLen);
        this.filteredLen -= drop;
        this.base += drop;
      }
    }
    if (this.nextT < this.base) this.nextT = this.base;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0]) return true;
    const ch = input[0];

    if (this.passthrough) {
      for (let i = 0; i < ch.length; i++) this.emitSample(ch[i]);
      return true;
    }

    this.processFallback(ch);
    return true;
  }
}

registerProcessor("brainage-mic-processor", BrainAgeMicProcessor);
