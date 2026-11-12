// One shared AudioContext for the whole app. Browsers start it suspended until a
// user gesture, so call getAudio() from a click or tap handler.
let ctx = null;

export function getAudio() {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
