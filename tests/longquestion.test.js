// Saved short question vs. a longer version on the page. Usage: node longquestion.test.js [extension dir]
const { JSDOM } = require('jsdom');
const fs = require('fs');
const dir = process.argv[2] || require('path').join(__dirname, '..');
const Q = 'Are you a current Government Official?';
const REST = 'A Government Official is an officer or employee of a Government at any level, or of any department, agency, or instrumentality of a Government; holder of or candidate for public office; political party or official of a political party; employee or other representative of a public international organization of which Governments are members (e.g. the World Bank or United Nations); members of a royal family; or other person acting for or on behalf of any of the foregoing. It also includes employees of State-Owned Entities.';
const combo = '<div class="ctl"><input id="x" role="combobox"></div><div id="menu"></div>';
const radios = '<div><label><input type="radio" name="g" value="Yes">Yes</label><label><input type="radio" name="g" value="No">No</label></div>';
async function run(body, q, a = 'No') {
  const dom = new JSDOM(`<form>${body}</form>`, { runScripts: 'outside-only' });
  const w = dom.window, d = w.document; let picked = null;
  w.Element.prototype.getClientRects = function () { return [{}]; };
  const x = d.getElementById('x');
  if (x) x.addEventListener('click', () => {
    const m = d.getElementById('menu'); m.innerHTML = '';
    ['Yes', 'No'].forEach(t => { const o = d.createElement('div'); o.setAttribute('role', 'option'); o.textContent = t;
      o.addEventListener('click', () => { picked = t; m.innerHTML = ''; }); m.appendChild(o); });
  });
  let listener;
  w.chrome = { storage: { local: { get: async () => ({ profile: { firstName: 'L', state: 'Illinois' }, answers: [{ q, a }], settings: {} }) } },
    runtime: { onMessage: { addListener: f => listener = listener || f }, sendMessage: async () => ({}) } };
  w.eval(fs.readFileSync(dir + '/fields.js', 'utf8')); w.eval(fs.readFileSync(dir + '/content.js', 'utf8'));
  await new Promise(r => listener({ type: 'FILL' }, {}, r));
  const r = d.querySelector('input[type=radio]:checked'); if (r) picked = r.value;
  w.close(); return picked;
}
(async () => {
  const cases = [
    ['linked label, text glued after "?"', `<div><label for="x">${Q}${REST}*</label>${combo}</div>`, Q, 'No'],
    ['linked label, no punctuation between lines', `<div><label for="x"><p>${Q.slice(0, -1)}</p><p>${REST}</p></label>${combo}</div>`, Q, 'No'],
    ['unlinked long text above', `<div><div><p>${Q}</p><p>${REST}</p></div><div>${combo}</div></div>`, Q, 'No'],
    ['radio version', `<div><div><p>${Q}</p><p>${REST}</p></div>${radios}</div>`, Q, 'No'],
    ['saved without "?"', `<div><label for="x">${Q}${REST}*</label>${combo}</div>`, 'are you a current government official', 'No'],
    ['different question stays empty', `<div><label for="x">Are you a former Government Official?${REST}*</label>${combo}</div>`, Q, null],
    ['one-word keyword does not match a long question', `<div><label for="x">${Q}${REST}*</label>${combo}</div>`, 'State', null],
  ];
  let bad = 0;
  for (const [n, h, q, want] of cases) { const got = await run(h, q); if (got !== want) bad++; console.log(got === want ? 'PASS' : 'FAIL', n, got === want ? '' : 'got ' + got); }
  process.exit(bad ? 1 : 0);
})();
