// Microphone input with the browser's speech processing turned off (it smears
// guitar tones). Delivers raw sample batches with their audio-clock frame index.
import { getAudio } from './context.js';

export class MicError extends Error {
  /** kind: 'insecure' | 'unsupported' | 'denied' | 'no-device' | 'busy' */
  constructor(kind, cause) { super(kind); this.kind = kind; this.cause = cause; }
}

let workletLoaded = null;

/**
 * Must be called from a user gesture. Returns
 * { sampleRate, settings, onBlock(cb) -> unsubscribe, stop() }.
 * cb receives { frame, samples: Float32Array }.
 */
// echoCancellation: on only for play-along with the backing on the speakers (no headphones):
// it removes the app's own sound from the microphone, at some cost to the guitar's tone.
export async function openMic({ deviceId, echoCancellation = false } = {}) {
  if (!window.isSecureContext) throw new MicError('insecure');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new MicError('unsupported');
  const ctx = getAudio();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        echoCancellation,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    });
  } catch (e) {
    const kind = { NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'no-device', OverconstrainedError: 'no-device', NotReadableError: 'busy', AbortError: 'busy' }[e.name] || 'busy';
    throw new MicError(kind, e);
  }
  if (!workletLoaded) workletLoaded = ctx.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
  await workletLoaded;

  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
  const mute = ctx.createGain();
  mute.gain.value = 0; // keeps the worklet pulled by the graph without playing the mic back
  source.connect(node).connect(mute).connect(ctx.destination);

  const listeners = new Set();
  node.port.onmessage = (e) => { for (const cb of listeners) cb(e.data); };
  const track = stream.getAudioTracks()[0];

  return {
    sampleRate: ctx.sampleRate,
    echoCancellation,
    settings: track.getSettings(),
    onBlock(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    stop() {
      listeners.clear();
      source.disconnect(); node.disconnect(); mute.disconnect();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
