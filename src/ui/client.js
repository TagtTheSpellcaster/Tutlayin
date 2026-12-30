// The page's side of the session. call(action, payload) -> Promise. The session runs in a worker; where module workers do not exist or the
// worker cannot start, it runs in the page (the page then stops while it works, as before 1.43.0).
export function createClient({ makeWorker, loadLocal } = {}) {
    makeWorker ??= () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    loadLocal ??= () => import('./session.js').then(m => m.createSession());
    const waiting = new Map();
    let next = 1, worker = null, local = null, answered = false;

    const runLocal = async ({ id, action, payload }) => {
        try { local ??= loadLocal(); const session = await local; settle(id, { result: session(action, payload) }); } catch (e) { console.error(e); settle(id, { error: e.message }); }
    };
    function settle(id, { result, error }) {
        const w = waiting.get(id);
        if (!w) return;
        waiting.delete(id);
        if (error !== undefined) w.reject(new Error(error)); else w.resolve(result);
    }
    // the worker never answered: everything asked so far is done here, in the same order
    async function fallBack() {
        worker = null; local ??= loadLocal();
        for (const w of [...waiting.values()]) await runLocal(w.message);
    }
    try {
        worker = makeWorker();
        worker.onmessage = ({ data }) => { answered = true; settle(data.id, data); };
        worker.onerror = ev => {
            ev.preventDefault?.();
            if (!answered) { worker?.terminate?.(); fallBack(); return; }
            for (const id of [...waiting.keys()]) settle(id, { error: ev.message || 'The generator stopped.' });
        };
    } catch { worker = null; }

    const call = (action, payload) => new Promise((resolve, reject) => {
        const message = { id: next++, action, payload };
        waiting.set(message.id, { resolve, reject, message });
        if (worker) worker.postMessage(message); else runLocal(message);
    });
    return { call, inWorker: () => !!worker };
}
