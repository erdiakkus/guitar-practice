// One microphone shared by every screen: opened on a user gesture, released when a
// screen that used it leaves. Errors are MicError (see mic.js).
import { openMic } from './mic.js';

let mic = null;
let opening = null;

export async function ensureMic(opts) {
  if (mic) return mic;
  if (!opening) opening = openMic(opts).then((m) => (mic = m)).finally(() => { opening = null; });
  return opening;
}

export const currentMic = () => mic;

export function releaseMic() {
  if (mic) { mic.stop(); mic = null; }
}
