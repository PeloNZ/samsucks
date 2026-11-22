// Sign in with a plex.tv/link code (or by scanning the QR code with a phone),
// then pick a server.
import qrcode from '../vendor/qrcode.js';
import { h, setText } from '../util/dom.js';
import { connection } from '../connection.js';
import { session } from '../session.js';
import * as router from '../router.js';
import { useAmbience } from '../ui/backdrop.js';
import { ServerPicker, statusText } from '../ui/server-picker.js';

export function LoginScreen({ onDone }) {
  const el = h('div', 'screen login');
  const ambience = useAmbience({ topLeft: '3a1518', topRight: '161922', bottomLeft: '1b1f2b', bottomRight: '2a1012' });
  const left = h('div', 'login-art', el);
  const art = h('img', '', left);
  art.src = 'img/mascot-512.png';
  const panel = h('div', 'login-panel', el);
  h('h1', 'login-title', panel).textContent = 'Sign in to Plex';
  const steps = h('ol', 'login-steps', panel);
  h('li', '', steps).innerHTML = 'On your phone or computer, go to <b>plex.tv/link</b>';
  h('li', '', steps).textContent = 'Enter this code:';
  const code = h('div', 'login-code', panel);
  const qrWrap = h('div', 'login-qr', panel);
  const qrBox = h('div', 'login-qr-box', qrWrap);
  h('div', 'login-qr-label', qrWrap).textContent = 'or scan to sign in';
  const status = h('div', 'login-status', panel);

  let flow = null;

  function showPicker(servers) {
    let picking = null;
    const picker = ServerPicker({
      servers,
      onPick(resource) {
        if (picking) picking.cancel();
        picking = connection.connectTo(session.token, resource, s => (s.kind === 'done' ? onDone() : picker.setStatus(s)));
      },
    });
    const destroy = () => picking && picking.cancel();
    router.replace(Object.assign(picker, { destroy }));
  }

  function onStatus(s) {
    if (s.kind === 'code') {
      setText(code, s.code);
      const qr = qrcode(0, 'M');
      qr.addData(s.qrUrl);
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
    }
    setText(status, statusText(s));
    if (s.kind === 'pick') showPicker(s.servers);
    else if (s.kind === 'done') onDone();
  }

  function start() {
    if (flow) flow.cancel();
    setText(status, '');
    flow = connection.signIn(onStatus);
  }

  start();

  return {
    el,
    name: 'login',
    ambience,
    onKey(action) {
      if (action === 'enter') {
        start();
        return true;
      }
      return false;
    },
    destroy() {
      if (flow) flow.cancel();
    },
  };
}
