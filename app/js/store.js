// On-device store: one versioned JSON document per key in localStorage.
// Unreadable documents are kept under <key>_corrupt_<date> and replaced by defaults.
// Storage that throws (private mode, blocked site data) falls back to memory.
import { normaliseMetronome } from './metronome/meter.js';
import { normaliseSettings } from './settings.js';

export const DEFAULTS = {
  ga_settings_v1: {
    v: 1,
    leftHanded: false,
    a4Hz: 440,
    latencyMs: null,
    latencySource: 'estimate',
    theme: 'system',
    noiseGate: 0.5,
    tuner: { instrumentId: 'guitar6', tuningId: 'standard', mode: 'auto' },
    customTunings: [],
    headphones: true,
    backing: { guitar: true, melody: true, bass: true },
  },
  ga_practice_v1: { v: 1, attempts: [], best: {}, lastBpm: {}, loop: false, section: {}, adaptive: false, custom: { chords: ['G:maj', 'C:maj'], beatsPerChord: 4 } },
  ga_metronome_v1: {
    v: 1,
    bpm: 100,
    meter: { beats: 4, unit: 4 },
    accents: ['accent', 'normal', 'normal', 'normal'],
    subdivision: 'quarter',
    sound: 'click',
    volume: 80,
    countInBars: 0,
    training: { playBars: 0, muteBars: 0, rampBpm: 0, rampEveryBars: 4, maxBpm: 300, stopAfterBars: 0 },
  },
  ga_quiz_v1: { v: 1, bestStreak: { shape: 0, ear: 0, play: 0, memory: 0, draw: 0 }, chordSet: 'open-major-minor', mode: 'shape', timer: false, playSet: 'open-major-minor' },
  ga_path_v1: { v: 1, passed: {} },
};

export const KEYS = Object.keys(DEFAULTS);

const MAX_ATTEMPTS = 500;
const clone = (o) => JSON.parse(JSON.stringify(o));

// Forward migrations per key: { [fromVersion]: (doc) => doc at fromVersion + 1 }
const MIGRATIONS = { ga_settings_v1: {}, ga_practice_v1: {}, ga_metronome_v1: {}, ga_quiz_v1: {}, ga_path_v1: {} };

// Rules applied after every load, so a stored document can never break them.
const NORMALISE = { ga_metronome_v1: normaliseMetronome, ga_settings_v1: normaliseSettings };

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

  /** Every document as one JSON-ready object, for a backup file. */
  function exportAll(now = new Date()) {
    return { app: 'guitar-practice', exportedAt: now.toISOString(), docs: Object.fromEntries(KEYS.map((k) => [k, load(k)])) };
  }

  /**
   * Restores a backup made by exportAll. Every document is checked before anything is written,
   * so a bad file changes nothing. Throws Error with a message for the user.
   */
  function importAll(data) {
    if (!data || data.app !== 'guitar-practice' || typeof data.docs !== 'object' || !data.docs) throw new Error('This is not a backup from this app.');
    const docs = Object.entries(data.docs).filter(([k]) => KEYS.includes(k));
    if (!docs.length) throw new Error('The backup holds no data.');
    for (const [k, doc] of docs) {
      if (!doc || typeof doc !== 'object' || typeof doc.v !== 'number' || doc.v > DEFAULTS[k].v) throw new Error('The backup is damaged or from a newer version of the app.');
    }
    for (const [k, doc] of docs) save(k, doc);
    return docs.map(([k]) => k);
  }

  return { load, save, addAttempt, exportAll, importAll };
}

const fallback = { getItem: () => null, setItem: () => { throw new Error('no storage'); } };
export const store = createStore(typeof localStorage !== 'undefined' ? localStorage : fallback);
