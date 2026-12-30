// The session in a web worker: the page stays responsive while a language is generated. One message in, one message out.
import { createSession } from './session.js';

const session = createSession();
self.onmessage = ({ data: { id, action, payload } }) => {
    try { self.postMessage({ id, result: session(action, payload) }); } catch (e) { console.error(e); self.postMessage({ id, error: e.message }); }
};
