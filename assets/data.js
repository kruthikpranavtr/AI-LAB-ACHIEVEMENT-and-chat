/* One place where every page gets its lists.
   With the club server: from the database. Without it (GitHub Pages): from assets/<list>.json. */
window.AILab = (() => {
  const { hostname, port } = window.location;
  const isLocal = ['localhost', '127.0.0.1', ''].includes(hostname);
  const API = hostname.endsWith('.github.io') ? '' : isLocal && port !== '5000' ? 'http://localhost:5000/api' : '/api';
  const KINDS = ['achievements', 'projects', 'visitors', 'events', 'team', 'collaborations'];

  const read = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch (e) { /* private window */ } };

  let check;
  /** true when the club server answers */
  const online = () => (check = check || (async () => {
    if (!API) return false;
    try {
      const res = await fetch(`${API}/health`, { signal: AbortSignal.timeout(8000) });
      return res.ok && (await res.json()).success === true;
    } catch (e) { return false; }
  })());

  /** Calls the server. Throws an Error with a readable message. */
  async function call(path, { method = 'GET', body } = {}) {
    const token = read('ai_club_token');
    let res;
    try {
      res = await fetch(`${API}/v1/${path}`, {
        method,
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body),
      });
    } catch (e) { throw new Error('The server does not answer. Please try again later.'); }
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && token) { write('ai_club_token', null); write('ai_club_user', null); }
    if (!res.ok || !json.success) throw Object.assign(new Error(json.message || 'Something went wrong. Please try again.'), { status: res.status });
    return json;
  }

  async function file(kind) {
    const res = await fetch(`assets/${kind}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`The list "${kind}" could not be loaded.`);
    const list = await res.json();
    return Array.isArray(list) ? list : [];
  }

  /** The whole list */
  async function load(kind) {
    if (!KINDS.includes(kind)) throw new Error(`Unknown list ${kind}`);
    return (await online()) ? (await call(`${kind}?limit=500`)).data[kind] : file(kind);
  }

  const session = {
    user() { try { return read('ai_club_token') && JSON.parse(read('ai_club_user')); } catch (e) { return null; } },
    save(token, user) { write('ai_club_token', token); write('ai_club_user', JSON.stringify(user)); },
    clear() { write('ai_club_token', null); write('ai_club_user', null); },
  };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  /** Only normal web links and files of this site; anything else becomes empty */
  const link = (v) => (/^(https?:\/\/|assets\/)/i.test(String(v || '').trim()) ? esc(String(v).trim()) : '');
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? new Date(`${v}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : String(v || ''));

  return { API, KINDS, online, call, file, load, session, esc, link, today, day };
})();
