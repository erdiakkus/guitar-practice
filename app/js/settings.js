// Settings rules (pure): checks applied to ga_settings_v1 on every load, and the
// mapping from the noise-gate setting to a signal level.
import { checkCustomTuning } from './data/tunings.js';

export const A4_MIN = 432;
export const A4_MAX = 446;

/** Noise gate 0..1 to the RMS level below which the tuner ignores sound: -70 dB to -20 dB. */
export const gateDb = (gate) => -70 + 50 * gate;
export const gateRms = (gate) => 10 ** (gateDb(gate) / 20);

export function normaliseSettings(doc, def) {
  const a4 = Math.round(Number(doc.a4Hz));
  const gate = Number(doc.noiseGate);
  const kept = [];
  for (const t of Array.isArray(doc.customTunings) ? doc.customTunings : []) {
    if (t && typeof t.id === 'string' && t.id.startsWith('custom-') && checkCustomTuning(t, kept).ok) kept.push({ id: t.id, name: t.name.trim(), group: 'custom', instrumentId: 'guitar6', strings: [...t.strings] });
  }
  const latency = Number(doc.latencyMs);
  return {
    ...doc,
    leftHanded: doc.leftHanded === true,
    a4Hz: a4 >= A4_MIN && a4 <= A4_MAX ? a4 : def.a4Hz,
    noiseGate: gate >= 0 && gate <= 1 ? gate : def.noiseGate,
    latencyMs: doc.latencyMs != null && latency >= 0 && latency <= 1000 ? Math.round(latency) : null,
    latencySource: doc.latencyMs != null && ['loopback', 'tap'].includes(doc.latencySource) ? doc.latencySource : 'estimate',
    tuner: { ...def.tuner, ...(doc.tuner || {}) },
    theme: ['system', 'light', 'dark'].includes(doc.theme) ? doc.theme : 'system',
    chordView: doc.chordView === 'fretboard' ? 'fretboard' : 'diagram',
    headphones: doc.headphones !== false,
    backing: Object.fromEntries(['guitar', 'melody', 'bass'].map((k) => [k, !(doc.backing && doc.backing[k] === false)])),
    customTunings: kept,
  };
}
