const $ = s => document.querySelector(s);

// Build profile form
const host = $('#profile');
let lastG = null, grid = null;
for (const f of PROFILE_FIELDS) {
  if (f.g !== lastG) {
    lastG = f.g;
    const h = document.createElement('h2'); h.textContent = f.g; host.appendChild(h);
    grid = document.createElement('div'); grid.className = 'grid'; host.appendChild(grid);
  }
  const w = document.createElement('div');
  const lab = document.createElement('label'); lab.textContent = f.l; w.appendChild(lab);
  let inp;
  if (f.t === 'long') { inp = document.createElement('textarea'); w.className = 'full'; inp.style.minHeight = '140px'; }
  else if (f.t === 'yn') {
    inp = document.createElement('select');
    ['', 'Yes', 'No'].forEach(v => inp.add(new Option(v || '(skip)', v)));
  } else {
    inp = document.createElement('input'); inp.type = 'text';
    if (f.t === 'eeo') inp.placeholder = 'e.g. Decline to self-identify';
  }
  inp.id = 'f_' + f.k; w.appendChild(inp); grid.appendChild(w);
}

function addRow(q = '', a = '') {
  const r = document.createElement('div'); r.className = 'row';
  r.innerHTML = `<input type="text" class="q" placeholder="keywords, e.g. pronouns, preferred pronouns"><textarea class="a" placeholder="Your answer"></textarea><button class="sec">✕</button>`;
  r.querySelector('.q').value = q; r.querySelector('.a').value = a;
  r.querySelector('button').onclick = () => r.remove();
  $('#answers').appendChild(r);
}
$('#addAns').onclick = () => addRow();

(async () => {
  try { await chrome.runtime.sendMessage({ type: 'SEED' }); } catch (e) { /* ignore */ }
  const d = await chrome.storage.local.get(['profile', 'answers', 'settings', 'resume']);
  const p = d.profile || {};
  PROFILE_FIELDS.forEach(f => { $('#f_' + f.k).value = p[f.k] || ''; });
  if (!p.lgbtq) {   // carry over an older custom answer like "part of LGBTQ+ community?"
    const row = (d.answers || []).find(a => /lgbt|\bqueer\b/i.test(a.q || ''));
    if (row) $('#f_lgbtq').value = row.a;
  }
  (d.answers || []).forEach(a => addRow(a.q, a.a));
  if (!(d.answers || []).length) addRow();
  const s = d.settings || {};
  $('#autoConsent').checked = !!s.autoConsent;
  $('#aiEnabled').checked = !!s.aiEnabled;
  $('#apiKey').value = s.apiKey || '';
  $('#model').value = s.model || '';
  $('#resumeName').textContent = d.resume ? 'Current: ' + d.resume.name : '';
})();

$('#resume').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    await chrome.storage.local.set({ resume: { name: f.name, type: f.type, dataUrl: r.result } });
    $('#resumeName').textContent = 'Current: ' + f.name;
  };
  r.readAsDataURL(f);
};
$('#clearResume').onclick = async () => {
  await chrome.storage.local.remove('resume'); $('#resumeName').textContent = ''; $('#resume').value = '';
};

$('#save').onclick = async () => {
  const profile = {};
  PROFILE_FIELDS.forEach(f => { profile[f.k] = $('#f_' + f.k).value.trim(); });
  const answers = [...document.querySelectorAll('.row')]
    .map(r => ({ q: r.querySelector('.q').value.trim(), a: r.querySelector('.a').value.trim() }))
    .filter(x => x.q && x.a);
  const settings = {
    autoConsent: $('#autoConsent').checked, aiEnabled: $('#aiEnabled').checked,
    apiKey: $('#apiKey').value.trim(), model: $('#model').value.trim()
  };
  await chrome.storage.local.set({ profile, answers, settings });
  $('#saved').textContent = 'Saved ✓'; setTimeout(() => $('#saved').textContent = '', 2000);
};

$('#export').onclick = async () => {
  const d = await chrome.storage.local.get(['profile', 'answers', 'settings', 'resume']);
  const settings = { ...(d.settings || {} ) }; delete settings.apiKey;
  const blob = new Blob([JSON.stringify({ profile: d.profile || {}, answers: d.answers || [], settings, resume: d.resume || null }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'profile.json';
  document.body.appendChild(a); a.click(); a.remove();
  $('#bk').textContent = 'Exported as profile.json (check your Downloads folder).';
};
$('#import').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    try {
      const d = JSON.parse(r.result);
      const cur = (await chrome.storage.local.get('settings')).settings || {};
      const out = { profile: d.profile || {}, answers: d.answers || [], settings: { ...(d.settings || {}), apiKey: cur.apiKey || '' } };
      if (d.resume) out.resume = d.resume;
      await chrome.storage.local.set(out);
      location.reload();
    } catch (err) { $('#bk').textContent = 'That file could not be read.'; }
  };
  r.readAsText(f);
};
