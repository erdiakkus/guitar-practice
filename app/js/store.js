// On-device store: one versioned JSON document per key in localStorage.
// Unreadable documents are kept under <key>_corrupt_<date> and replaced by defaults.
// Storage that throws (private mode, blocked site data) falls back to memory.
import { normaliseMetronome } from './metronome/meter.js';

export const DEFAULTS = {
  ga_settings_v1: {
    v: 1,
    leftHanded: false,
    a4Hz: 440,
    latencyMs: null,
    latencySource: 'estimate',
    theme: 'system',
    tuner: { instrumentId: 'guitar6', tuningId: 'standard', mode: 'auto' },
  },
  ga_practice_v1: { v: 1, attempts: [], best: {}, lastBpm: {} },
  ga_metronome_v1: { v: 1, bpm: 100, meter: { beats: 4, unit: 4 }, accents: ['accent', 'normal', 'normal', 'normal'] },
};

const MAX_ATTEMPTS = 500;
const clone = (o) => JSON.parse(JSON.stringify(o));

// Forward migrations per key: { [fromVersion]: (doc) => doc at fromVersion + 1 }
const MIGRATIONS = { ga_settings_v1: {}, ga_practice_v1: {}, ga_metronome_v1: {} };

// Rules applied after every load, so a stored document can never break them.
const NORMALISE = { ga_metronome_v1: normaliseMetronome };

export function createStore(storage) {
  const memory = new Map();
  const get = (k) => { try { return storage.getItem(k); } catch { return memory.get(k) ?? null; } };
  const set = (k, v) => { try { storage.setItem(k, v); } catch { memory.set(k, v); } };

  function load(key) {
    const def = DEFAULTS[key];
    if (!def) throw new Error(`unknown store key ${key}`);
    const raw = get(key);
    if (raw == null) return clone(def);
    let doc;
    try { doc = JSON.parse(raw); } catch { doc = null; }
    if (!doc || typeof doc !== 'object' || typeof doc.v !== 'number' || doc.v > def.v) {
      set(`${key}_corrupt_${new Date().toISOString().slice(0, 10)}`, raw);
      return clone(def);
    }
    while (doc.v < def.v) doc = MIGRATIONS[key][doc.v](doc);
    const merged = { ...clone(def), ...doc };
    return NORMALISE[key] ? NORMALISE[key](merged, def) : merged;
  }

  function save(key, doc) {
    set(key, JSON.stringify(doc));
    return doc;
  }

  /** Adds an attempt (newest first), updates the best score; returns { attempt, newBest }. */
  function addAttempt(attempt) {
    const p = load('ga_practice_v1');
    p.attempts.unshift(attempt);
    p.attempts.length = Math.min(p.attempts.length, MAX_ATTEMPTS);
    const prev = p.best[attempt.exerciseId];
    const newBest = attempt.score > 0 && (!prev || attempt.score > prev.score);
    if (newBest) p.best[attempt.exerciseId] = { score: attempt.score, bpm: attempt.bpm, at: attempt.at };
    save('ga_practice_v1', p);
    return { attempt, newBest };
  }

  return { load, save, addAttempt };
}

const fallback = { getItem: () => null, setItem: () => { throw new Error('no storage'); } };
export const store = createStore(typeof localStorage !== 'undefined' ? localStorage : fallback);
