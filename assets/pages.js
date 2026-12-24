var r=document.documentElement,k='ai-club-theme';try{r.dataset.theme=localStorage.getItem(k)||'dark'}catch(e){}
function toggleTheme(){var t=r.dataset.theme==='light'?'dark':'light';r.dataset.theme=t;try{localStorage.setItem(k,t)}catch(e){}}

// Fills every <section data-list="events|team|collaborations|achievements"> of the page
document.addEventListener('DOMContentLoaded', () => {
  if (!window.AILab) return;
  const { esc, link, day, today, load } = AILab;
  const more = (url, text) => (link(url) ? `<p><a href="${link(url)}" target="_blank" rel="noopener">${text}</a></p>` : '');
  const lastDay = (e) => e.endDate || e.date;
  const card = {
    events: (e) => `<article><p class="tag">${esc(e.type || 'Event')}</p><h3>${esc(e.title)}</h3>
      <p><strong>${esc(day(e.date))}${e.endDate && e.endDate !== e.date ? ` to ${esc(day(e.endDate))}` : ''}</strong>${e.time ? `, ${esc(e.time)}` : ''}</p>
      ${e.place ? `<p>${esc(e.place)}</p>` : ''}${e.details ? `<p>${esc(e.details)}</p>` : ''}${more(e.link, 'Details')}</article>`,
    team: (m) => `<article><h3>${esc(m.name)}</h3><p class="tag">${esc(m.role)}</p><p>${esc([m.year, m.department].filter(Boolean).join(', '))}</p>${more(m.link, 'Profile')}</article>`,
    collaborations: (c) => `<article><h3>${esc(c.name)}</h3>${c.since ? `<p class="tag">Since ${esc(c.since)}</p>` : ''}<p>${esc(c.details)}</p>${more(c.link, 'Website')}</article>`,
    achievements: (a) => `<article><p class="tag">${esc(day(a.date))}</p><h3>${esc(a.title)}</h3><p><strong>${esc(a.metric)}</strong></p><p>${esc(a.recipient)}</p></article>`,
  };
  const block = (title, html) => (html ? `<h2>${title}</h2><div class="grid">${html}</div>` : '');

  document.querySelectorAll('[data-list]').forEach(async (box) => {
    const kind = box.dataset.list;
    try {
      let list = await load(kind);
      if (box.dataset.type) list = list.filter((e) => (e.type || e.category) === box.dataset.type);
      const html = (items) => items.map(card[kind]).join('');
      if (kind === 'events') {
        const next = list.filter((e) => lastDay(e) >= today()).sort((a, b) => a.date.localeCompare(b.date));
        const past = list.filter((e) => lastDay(e) < today()).sort((a, b) => b.date.localeCompare(a.date));
        box.innerHTML = block('Coming up', html(next)) + block('Past', html(past));
      } else {
        if (kind === 'team') list.sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.name.localeCompare(b.name));
        if (kind === 'achievements') list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        box.innerHTML = block(esc(box.dataset.title), html(list));
      }
      if (list.length && kind !== 'achievements') document.querySelectorAll('[data-empty]').forEach((el) => { el.hidden = true; });
    } catch (e) {
      box.innerHTML = `<p class="lead" role="alert">${esc(e.message)}</p>`;
    }
  });
});
