// S02: the microphone card, in every state. The caller wires the button (data-action="mic").
import { icon } from './icons.js';

const TEXT = {
  prompt: ['The app needs to hear your guitar', 'Sound is analysed on this device. Nothing is recorded or sent anywhere.', 'Allow microphone'],
  denied: ['Microphone is blocked', 'Open the site settings in your browser (on iPhone: Settings, Safari, Microphone), allow the microphone, then try again.', 'Try again'],
  'no-device': ['No microphone found', 'Connect a microphone or headset, then try again.', 'Try again'],
  insecure: ['Microphone needs a secure page', 'Open the app from its https address, or from localhost on this computer.', null],
  unsupported: ['This browser cannot use the microphone', 'Try a current version of Safari, Chrome, Edge or Firefox.', null],
  busy: ['The microphone did not start', 'Another app may be using it. Close that app, then try again.', 'Try again'],
};

/** kind: 'prompt' | MicError kind. lead: optional sentence for the screen (what the mic is for). */
export function permissionCard(kind, { lead } = {}) {
  const [title, body, action] = TEXT[kind] || TEXT.busy;
  const ok = kind === 'prompt';
  return `<section class="card perm ${ok ? '' : 'denied'}" aria-labelledby="perm-title">
    ${icon(ok ? 'mic' : 'mic-off')}
    <h2 id="perm-title">${title}</h2>
    ${lead && ok ? `<p class="small">${lead}</p>` : ''}
    <p class="small muted">${body}</p>
    ${action ? `<button class="btn primary" type="button" data-action="mic">${action}</button>` : ''}
  </section>`;
}
