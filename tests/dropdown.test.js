// Country phone code + State dropdowns. Usage: node dropdown.test.js [extension dir]
const { JSDOM } = require('jsdom');
const fs = require('fs');
const assert = require('assert');
const dir = process.argv[2] || require('path').join(__dirname, '..');
const STATES = ['Illinois', 'Texas', 'United States Minor Outlying Islands', 'Virgin Islands, U.S.'];
const CODES = ['Antigua and Barbuda (+1)', 'Canada (+1)', 'United Kingdom (+44)',
  'United States Minor Outlying Islands (+1)', 'United States of America (+1)', 'Virgin Islands, U.S. (+1)'];

// stateOpen: the State menu is still on screen when the phone code field is reached
// late: the phone code menu renders after a delay, as on slow pages
async function run({ phoneCode, country = 'United States', stateOpen = false, late = 0, native = false, codes = CODES }) {
  const dom = new JSDOM(`<form>
    <div class="f"><label for="st">State</label><div class="ctl"><input id="st" role="combobox"></div><div class="menu" id="m-st"></div></div>
    <div class="f"><label for="pc">Country Phone Code*</label>${native
      ? `<select id="pc"><option value="">Select</option>${codes.map(c => `<option>${c}</option>`).join('')}</select>`
      : '<div class="ctl"><input id="pc" role="combobox"></div><div class="menu" id="m-pc"></div>'}</div></form>`, { runScripts: 'outside-only' });
  const w = dom.window, d = w.document, picked = { st: null, pc: null };
  w.Element.prototype.getClientRects = function () { return [{}]; };
  const draw = (id, list, sticky) => {
    const menu = d.getElementById('m-' + id);
    menu.innerHTML = '';
    list.forEach(t => {
      const o = d.createElement('div'); o.setAttribute('role', 'option'); o.textContent = t;
      o.addEventListener('click', () => { picked[id] = t; if (!sticky) menu.innerHTML = ''; });
      menu.appendChild(o);
    });
  };
  const wire = (id, list, sticky, delay) => {
    const el = d.getElementById(id);
    el.addEventListener('click', () => setTimeout(() => draw(id, list, sticky), delay));
    el.addEventListener('input', () => draw(id, list.filter(t => t.toLowerCase().includes(el.value.toLowerCase())), sticky));
  };
  wire('st', STATES, stateOpen, 0);
  if (!native) wire('pc', codes, false, late);
  let listener;
  w.chrome = { storage: { local: { get: async () => ({ profile: { state: 'Illinois', country, phoneCode }, answers: [], settings: {} }) } },
    runtime: { onMessage: { addListener: f => listener = listener || f }, sendMessage: async () => ({}) } };
  w.eval(fs.readFileSync(dir + '/fields.js', 'utf8'));
  w.eval(fs.readFileSync(dir + '/content.js', 'utf8'));
  await new Promise(res => listener({ type: 'FILL' }, {}, res));
  if (native) picked.pc = d.getElementById('pc').value || null;
  w.close();
  return picked;
}
(async () => {
  const ALTS = '+1 // United States of America (+1) // United States (+1) // (+1) United States of America';
  const USA = 'United States of America (+1)';
  const cases = [
    ['bare +1', { phoneCode: '+1' }, USA],
    ['+1 United States', { phoneCode: '+1 United States' }, USA],
    ['alternatives', { phoneCode: ALTS }, USA],
    ['alternatives, no profile country', { phoneCode: ALTS, country: '' }, USA],
    ['State menu still open, slow phone menu', { phoneCode: ALTS, stateOpen: true, late: 300 }, USA],
    ['native select', { phoneCode: ALTS, native: true }, USA],
    ['Canada', { phoneCode: '+1 Canada' }, 'Canada (+1)'],
    ['UK', { phoneCode: '+44', country: 'United Kingdom' }, 'United Kingdom (+44)'],
    ['code first in options', { phoneCode: ALTS, codes: ['+1 Canada', '+1 United States Minor Outlying Islands', '+1 United States'] }, '+1 United States'],
    ['ambiguous +1 without any country is skipped', { phoneCode: '+1', country: '' }, null],
  ];
  let bad = 0;
  for (const [name, opt, want] of cases) {
    const got = await run(opt);
    let ok = true;
    try { assert.deepStrictEqual(got, { st: 'Illinois', pc: want }); } catch { ok = false; bad++; }
    console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got));
  }
  process.exit(bad ? 1 : 0);
})();
