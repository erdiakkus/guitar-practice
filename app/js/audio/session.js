// One microphone shared by every screen: opened on a user gesture, released when a screen that
// used it leaves. Errors are MicError (see mic.js). A request for the other echo-cancellation
// mode closes the open microphone and opens it again in that mode.
import { openMic } from './mic.js';

let mic = null;
let opening = null;

export async function ensureMic(opts = {}) {
  const echo = !!opts.echoCancellation;
  if (mic && mic.echoCancellation === echo) return mic;
  if (mic) releaseMic();
  if (!opening) opening = openMic({ ...opts, echoCancellation: echo }).then((m) => (mic = m)).finally(() => { opening = null; });
  return opening;
}

export const currentMic = () => mic;

export function releaseMic() {
  if (mic) { mic.stop(); mic = null; }
}
