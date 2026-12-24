/* The Manage page. With the club server an admin edits the database.
   Without it, changes stay in this browser until the list file is downloaded and uploaded to GitHub. */
(async () => {
  const { call, file, online, session, esc, day } = AILab;
  const UPLOAD = 'https://github.com/kruthikpranavtr/AI-LAB-ACHIEVEMENT-and-chat/upload/main/assets';
  const PHOTO = 'A https link, or assets/name.jpg after the photo is uploaded to the assets folder';

  // [field, label, kind of input, options]
  const LISTS = {
    achievements: { one: 'achievement', title: 'title', sub: (x) => `${day(x.date)} · ${x.recipient || ''}`, fields: [
      ['title', 'Title', 'text', { required: true }], ['category', 'Kind', 'select', { options: ['hackathon', 'competition', 'collaboration', 'certificate', 'other'] }],
      ['date', 'Date', 'date', { required: true }], ['recipient', 'Who', 'text', { required: true }], ['metric', 'Result', 'text', { required: true }],
      ['summary', 'Short text', 'area', { required: true, max: 1000 }], ['description', 'Full text', 'area'], ['proofUrl', 'Link to the proof', 'url'], ['image', 'Photo', 'text', { hint: PHOTO }],
      ['featured', 'Show at the top', 'check']], fix: (x) => ({ ...x, year: Number(x.date.slice(0, 4)), description: x.description || x.summary }) },
    projects: { one: 'project', title: 'title', sub: (x) => `${x.status} · ${x.year} · ${(x.team || []).map((m) => m.name || m).join(', ')}`, fields: [
      ['title', 'Title', 'text', { required: true }], ['category', 'Area', 'select', { options: ['Generative AI', 'AI Agents', 'LLM & RAG', 'Computer Vision', 'NLP', 'Machine Learning', 'Deep Learning', 'Robotics', 'Web & AI', 'Automation'] }],
      ['status', 'Status', 'select', { options: ['Ongoing', 'Completed', 'Prototype', 'Research'] }], ['year', 'Year', 'number', { required: true }],
      ['shortDescription', 'Short text', 'area', { required: true, max: 500 }], ['description', 'Full text', 'area'], ['problem', 'Problem', 'area'], ['solution', 'Solution', 'area'],
      ['features', 'Features, one per line', 'lines'], ['technologies', 'Technologies, separated by commas', 'commas'], ['team', 'Team, one per line: Name - Role', 'people'],
      ['github', 'GitHub link', 'url'], ['demo', 'Website or demo link', 'url'], ['outcome', 'Result', 'area'], ['image', 'Photo', 'text', { hint: PHOTO }], ['featured', 'Show at the top', 'check']],
      fix: (x) => ({ ...x, timelineStage: x.status }) },
    visitors: { one: 'visitor', title: 'name', sub: (x) => `${x.role || ''} · ${x.organization} · ${day(x.date)}`, fields: [
      ['name', 'Name', 'text', { required: true }], ['role', 'Job title', 'text', { required: true }], ['organization', 'Organization', 'text', { required: true }],
      ['category', 'Group', 'select', { options: ['Industry', 'Academic', 'Research', 'Faculty', 'Alumni', 'Entrepreneur', 'Guest Speaker', 'Community'] }],
      ['date', 'Date of the visit', 'date', { required: true }], ['event', 'Event or session', 'text'], ['description', 'About the visit', 'area'], ['contribution', 'What they shared', 'area'],
      ['topics', 'Topics, separated by commas', 'commas'], ['image', 'Photo', 'text', { hint: PHOTO }], ['featured', 'Show at the top', 'check']],
      fix: (x) => ({ ...x, designation: x.role, visitDate: x.date, displayDate: day(x.date), year: x.date.slice(0, 4), message: x.contribution, images: x.image ? [x.image] : [] }) },
    events: { one: 'event', title: 'title', sub: (x) => `${x.type} · ${day(x.date)} · ${x.place || ''}`, fields: [
      ['title', 'Title', 'text', { required: true }], ['type', 'Kind', 'select', { options: ['Event', 'Talk', 'Workshop', 'Hackathon', 'Contest'] }],
      ['date', 'First day', 'date', { required: true }], ['endDate', 'Last day, if it is longer than one day', 'date'], ['time', 'Time', 'text'], ['place', 'Place', 'text'], ['details', 'Details', 'area'], ['link', 'Link to register or read more', 'url']] },
    team: { one: 'member', title: 'name', sub: (x) => [x.role, x.year, x.department].filter(Boolean).join(' · '), fields: [
      ['name', 'Name', 'text', { required: true }], ['role', 'Role', 'text', { required: true }], ['year', 'Year', 'text', { hint: 'For example: II year' }], ['department', 'Department', 'text'], ['link', 'Profile link', 'url'], ['order', 'Place in the list (1 is first)', 'number']],
      fix: (x) => ({ ...x, order: x.order || 100 }) },
    collaborations: { one: 'partner', title: 'name', sub: (x) => x.since || '', fields: [
      ['name', 'Name', 'text', { required: true }], ['since', 'Since', 'text'], ['details', 'What you do together', 'area'], ['link', 'Website', 'url']] },
  };

  const $ = (id) => document.getElementById(id);
  const label = (kind) => kind[0].toUpperCase() + kind.slice(1);
  const server = await online();
  let kind = LISTS[location.hash.slice(1)] ? location.hash.slice(1) : 'achievements';
  let items = [];
  let editing = null;

  const say = (text) => { $('status').textContent = text; $('status').hidden = !text; };

  // ---------- where the list is kept ----------
  const draftKey = (name) => `ai_lab_draft_${name}`;
  const draft = (name) => { try { return JSON.parse(localStorage.getItem(draftKey(name))); } catch (e) { return null; } };
  const newId = () => (['projects', 'visitors'].includes(kind) ? Math.max(0, ...items.map((x) => Number(x.id) || 0)) + 1 : `${kind.slice(0, 3)}-${Date.now().toString(36)}`);
  const store = server ? {
    list: async () => (await call(`${kind}?limit=500`)).data[kind],
    save: (item, old) => call(old ? `${kind}/${encodeURIComponent(old.id)}` : kind, { method: old ? 'PUT' : 'POST', body: item }),
    remove: (item) => call(`${kind}/${encodeURIComponent(item.id)}`, { method: 'DELETE' }),
  } : {
    list: async () => draft(kind) || file(kind),
    save: async (item, old) => {
      const next = { ...old, ...item, id: old ? old.id : newId() };
      keep(old ? items.map((x) => (x.id === old.id ? next : x)) : [next, ...items]);
    },
    remove: async (item) => keep(items.filter((x) => x.id !== item.id)),
  };
  function keep(list) {
    try { localStorage.setItem(draftKey(kind), JSON.stringify(list)); } catch (e) { throw new Error('This browser does not allow saving. Turn off the private window.'); }
  }

  // ---------- the form ----------
  const toText = (type, v) => {
    if (type === 'commas') return (v || []).join(', ');
    if (type === 'lines') return (v || []).join('\n');
    if (type === 'people') return (v || []).map((m) => (typeof m === 'string' ? m : [m.name, m.role].filter(Boolean).join(' - '))).join('\n');
    return v ?? '';
  };
  const split = (text, by) => text.split(by).map((s) => s.trim()).filter(Boolean);
  const fromForm = (type, el) => {
    if (type === 'check') return el.checked;
    const v = el.value.trim();
    if (type === 'number') return v ? Number(v) : '';
    if (type === 'commas') return split(v, ',');
    if (type === 'lines') return split(v, '\n');
    if (type === 'people') return split(v, '\n').map((s) => { const [name, ...role] = s.split(/\s[-–]\s/); return { name: name.trim(), role: role.join(' - ').trim() || 'Member' }; });
    return v;
  };

  function input([name, text, type, o = {}], item) {
    const value = item ? item[name] : name === 'year' && type === 'number' ? new Date().getFullYear() : '';
    const must = o.required ? ' required' : '';
    if (type === 'check') return `<label class="check"><input type="checkbox" name="${name}"${value ? ' checked' : ''}> ${text}</label>`;
    let field;
    if (type === 'select') {
      const options = value && !o.options.includes(value) ? [value, ...o.options] : o.options;
      field = `<select name="${name}">${options.map((x) => `<option${x === value ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    } else if (['area', 'lines', 'people'].includes(type)) field = `<textarea name="${name}" rows="3" maxlength="${o.max || 5000}"${must}>${esc(toText(type, value))}</textarea>`;
    else field = `<input name="${name}" type="${{ date: 'date', url: 'url', number: 'number' }[type] || 'text'}" value="${esc(toText(type, value))}"${type === 'url' ? ' placeholder="https://" pattern="https?://.+"' : ''}${type === 'number' ? ' min="1" max="2100"' : ''}${must}>`;
    return `<label>${text}${o.required ? ' *' : ''}${field}${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
  }

  function openEditor(item) {
    editing = item;
    const form = $('editor');
    form.innerHTML = `<h2>${item ? 'Change' : 'Add'} ${LISTS[kind].one}</h2>${LISTS[kind].fields.map((f) => input(f, item)).join('')}
      <div class="bar"><button class="main" type="submit">Save</button><button type="button" id="cancel">Cancel</button></div>`;
    form.hidden = false;
    $('cancel').onclick = () => { form.hidden = true; };
    form.scrollIntoView({ block: 'start' });
    form.querySelector('input,textarea').focus({ preventScroll: true });
  }

  $('editor').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    let item = Object.fromEntries(LISTS[kind].fields.map(([name, , type]) => [name, fromForm(type, form.elements[name])]));
    if (item.endDate && item.endDate < item.date) return say('The last day is before the first day.');
    if (LISTS[kind].fix) item = LISTS[kind].fix(item);
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      await store.save(item, editing);
      form.hidden = true;
      await show(server ? 'Saved. It is on the website now.' : `Saved in this browser. Download ${kind}.json when you are ready.`);
    } catch (err) { say(err.message); $('status').scrollIntoView({ block: 'center' }); }
    button.disabled = false;
  };

  // ---------- the pages of this tool ----------
  function tabs() {
    const names = [...Object.keys(LISTS), ...(server ? ['messages'] : [])];
    $('tabs').innerHTML = names.map((n) => `<button type="button" aria-pressed="${n === kind}" data-tab="${n}">${label(n)}</button>`).join('');
    $('tabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { kind = b.dataset.tab; history.replaceState(null, '', `#${kind}`); show(); }; });
  }

  async function show(text = '') {
    tabs();
    say(text);
    $('editor').hidden = true;
    $('bar').innerHTML = '';
    $('rows').innerHTML = '';
    const current = kind;
    try {
      if (kind === 'messages') return await showMessages();
      const list = await store.list();
      if (current !== kind) return;
      items = list;
    } catch (err) { return say(err.message); }

    const changed = !server && draft(kind);
    $('bar').innerHTML = `<button class="main" type="button" id="add">Add ${LISTS[kind].one}</button><span>${items.length} in the list</span>
      ${server ? '' : `<button type="button" id="download">Download ${kind}.json</button>`}${changed ? '<button type="button" id="discard">Drop my changes</button>' : ''}`;
    $('add').onclick = () => { say(''); openEditor(null); };
    if (!server) $('download').onclick = download;
    if (changed) $('discard').onclick = () => { if (confirm('Drop the changes that are only in this browser?')) { localStorage.removeItem(draftKey(kind)); show(); } };

    $('rows').innerHTML = items.length ? items.map((x, i) => `<li><div><strong>${esc(x[LISTS[kind].title])}</strong><small>${esc(LISTS[kind].sub(x))}</small></div>
      <button type="button" data-edit="${i}">Change</button><button type="button" data-remove="${i}">Delete</button></li>`).join('') : '<li>Nothing here yet.</li>';
    $('rows').querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => { say(''); openEditor(items[b.dataset.edit]); }; });
    $('rows').querySelectorAll('[data-remove]').forEach((b) => { b.onclick = async () => {
      const item = items[b.dataset.remove];
      if (!confirm(`Delete "${item[LISTS[kind].title]}"?`)) return;
      try { await store.remove(item); await show('Deleted.'); } catch (err) { say(err.message); }
    }; });
  }

  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`${JSON.stringify(items, null, 2)}\n`], { type: 'application/json' }));
    a.download = `${kind}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('status').innerHTML = `Now open the <a href="${UPLOAD}" target="_blank" rel="noopener">assets folder on GitHub</a>, drop ${kind}.json there and press "Commit changes". The website shows it after about a minute.`;
    $('status').hidden = false;
  }

  async function showMessages() {
    const { messages } = (await call('contact')).data;
    $('bar').innerHTML = `<span>${messages.filter((m) => m.status === 'new').length} new, ${messages.length} in total</span>`;
    $('rows').innerHTML = messages.length ? messages.map((m, i) => `<li><div><strong>${esc(m.name)}</strong> <a href="mailto:${esc(encodeURIComponent(m.email).replace('%40', '@'))}">${esc(m.email)}</a>
      <small>${esc(new Date(m.createdAt).toLocaleString('en-IN'))} · ${esc(m.interest)}</small><p>${esc(m.message)}</p></div>
      <select data-status="${i}" aria-label="Status of the message from ${esc(m.name)}" style="width:auto">${['new', 'read', 'replied', 'archived'].map((s) => `<option${s === m.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
      <button type="button" data-remove="${i}">Delete</button></li>`).join('') : '<li>No messages yet.</li>';
    $('rows').querySelectorAll('[data-status]').forEach((s) => { s.onchange = async () => {
      try { await call(`contact/${messages[s.dataset.status]._id}`, { method: 'PUT', body: { status: s.value } }); await show('Saved.'); } catch (err) { say(err.message); }
    }; });
    $('rows').querySelectorAll('[data-remove]').forEach((b) => { b.onclick = async () => {
      const m = messages[b.dataset.remove];
      if (!confirm(`Delete the message from ${m.name}?`)) return;
      try { await call(`contact/${m._id}`, { method: 'DELETE' }); await show('Deleted.'); } catch (err) { say(err.message); }
    }; });
  }

  // ---------- start ----------
  if (server) {
    let user = null;
    if (session.user()) try { user = (await call('auth/me')).data.user; } catch (e) { /* signed out below */ }
    if (!user) { $('intro').innerHTML = 'Please <a href="login.html?next=admin">sign in</a> with an admin account.'; return; }
    if (user.role !== 'admin') { $('intro').textContent = 'Your account is a member account. Only an admin can change the website.'; return; }
    if (location.hash === '#messages') kind = 'messages';
    $('intro').innerHTML = `Signed in as ${esc(user.name)}. Changes are on the website at once. <a href="login.html">My account</a>`;
  } else {
    $('intro').textContent = 'Prepare the lists of the website here. The website changes only after you download the list file and upload it to the GitHub repository, so only its owner can publish.';
  }
  $('app').hidden = false;
  await show();
})();
