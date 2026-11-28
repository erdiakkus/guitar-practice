// Metronome clicks, synthesised (own sounds). level: accent | normal | sub (a subdivision).
// out: the node to play into (default the speakers); the metronome passes its own gain so
// Stop can silence clicks that are already scheduled.
const PITCH = {
  click: { accent: 1600, normal: 1000, sub: 800 },
  beep: { accent: 1320, normal: 880, sub: 660 },
  soft: { accent: 880, normal: 660, sub: 520 },
  wood: { accent: 2200, normal: 1500, sub: 1200 },
};
const noiseCache = new WeakMap();

function noise(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = b.getChannelData(0);
    let x = 12345;
    for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; d[i] = (x / 0x3fffffff) - 1; }
    noiseCache.set(ctx, b);
  }
  return b;
}

export function scheduleClick(ctx, time, { accent = false, level = accent ? 'accent' : 'normal', sound = 'click', volume = 0.6, out = ctx.destination } = {}) {
  const peak = Math.max(0.0002, volume * (level === 'sub' ? 0.5 : 1) * ({ beep: 0.6, wood: 12 }[sound] || 1));
  const hz = (PITCH[sound] || PITCH.click)[level];
  const gain = ctx.createGain();
  const attack = sound === 'soft' ? 0.006 : 0.002;
  const length = { click: 0.045, beep: 0.07, soft: 0.12, wood: 0.03 }[sound] || 0.045;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  gain.connect(out);
  let src;
  if (sound === 'wood') {
    src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = hz; band.Q.value = 5;
    src.connect(band).connect(gain);
  } else {
    src = ctx.createOscillator();
    src.type = sound === 'beep' ? 'square' : sound === 'soft' ? 'triangle' : 'sine';
    src.frequency.value = hz;
    src.connect(gain);
  }
  src.start(time);
  src.stop(time + length + 0.01);
}
