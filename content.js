(() => {
  if (window.__appFillerLoaded) return;
  window.__appFillerLoaded = true;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => (s || '').replace(/[*✱_\-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

  const AUTO = {
    'given-name': 'firstName', 'family-name': 'lastName', 'name': 'fullName', 'email': 'email',
    'tel': 'phone', 'postal-code': 'zip', 'address-level2': 'city', 'address-level1': 'state',
    'country': 'country', 'country-name': 'country', 'organization': 'currentCompany',
    'organization-title': 'currentTitle', 'street-address': 'address', 'address-line1': 'address', 'url': 'portfolio'
  };

  // Order matters: more specific rules first.
  const RULES = [
    ['firstName', /first\s*name|given\s*name|forename/],
    ['lastName', /last\s*name|family\s*name|surname/],
    ['preferredName', /preferred\s*name|nickname/],
    ['email', /e\s*mail/],
    ['phoneCode', /country code|dial(ing)? code|calling code|phone code/],
    ['phone', /phone|mobile|telephone|\bcell\b/],
    ['linkedin', /linkedin/],
    ['github', /github/],
    ['portfolio', /portfolio|personal\s*(web)?site|website|your site/],
    ['zip', /\bzip\b|postal/],
    ['city', /\bcity\b|\btown\b/],
    ['state', /\bstate\b(?!\s+(the|your|why|how|if|any|that|whether|what|a|an|reason|name|briefly)\b)|province/],
    ['country', /country/],
    ['address', /address|street/],
    ['currentCompany', /current\s*(company|employer)|most recent\s*(company|employer)|(employer|company) name|name of (your )?(current |most recent )?(employer|company)/],
    // bare "employer" only in a short label: certification text ("release the Employer from any liability") is not this field
    ['currentCompany', /\bemployer\b/, 'short'],
    ['currentTitle', /current\s*(job\s*)?(title|position)|most recent\s*(job\s*)?title|job title/],
    ['school', /school|university|college|institution/],
    ['degree', /degree/],
    ['major', /\bmajor\b|field of study|discipline/],
    ['gradYear', /graduation\s*(year|date)/],
    ['yearsExperience', /years?\s*of\s*(relevant\s*|work\s*|professional\s*)?experience/],
    ['salary', /salary|compensation|pay expectation/],
    ['startDate', /start date|available to start|notice period|earliest.*start/],
    ['todayDate', /today'?s date|date signed|signature date|date of signature|^date$/],
    ['authorized', /authori[sz]ed to work|legally (authori[sz]ed|eligible)|work authori[sz]ation|right to work/],
    ['sponsorship', /sponsor/],
    ['relocate', /relocat/],
    ['lgbtq', /lgbt|\bqueer\b/],          // LGBTQ+, LGBT2QIA+, 2SLGBTQIA+ ... (not "genderqueer")
    // "Sex" means gender here, but never "sexual orientation" or "sex offender" (background-check questions)
    ['gender', /(?<!trans)gender|\bsex\b(?!\s*offend)/],
    ['race', /\brace\b|ethnic/],
    ['veteran', /veteran|military|armed forces/],
    ['disability', /disabilit/],
    ['hearAbout', /how did you hear|hear about (us|this)|referral source/],
    ['fullName', /^(full |legal |your )?name\b|full name/]
  ];

  // Only used when "auto-check consent boxes" is enabled in settings.
  const CONSENT_RE = /\b(agree|acknowledge|consent|certify|confirm|accept|i have read|i understand|privacy|terms)\b/;
  // Never auto-checked, even with consent auto-check on.
  const MARKETING_RE = /newsletter|marketing|promotion|job alert|talent (community|network)|stay in touch|future (opportunit|job|role)|receive .*(email|text|sms|message)|\bsms\b|text message|whatsapp/;
  const SPLIT = /\s*[;|,]\s*/;

  const isCombo = el => el.tagName !== 'SELECT' &&
    (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox' ||
      (el.tagName === 'INPUT' && el.getAttribute('aria-autocomplete') === 'list'));
  const isChecked = el => el.type === 'checkbox' ? el.checked : el.getAttribute('aria-checked') === 'true';
  const looseVisible = el => el.getClientRects().length > 0 || !!(el.parentElement && el.parentElement.getClientRects().length);

  // Question text that is not formally linked to the control (plain <div>/<label> above a custom dropdown):
  // climb a few levels and take the text block immediately before the field. Only the directly preceding
  // sibling is used, so a label that belongs to a different field is never picked up.
  function ancestorLabels(el) {
    let n = el;
    for (let i = 0; i < 7 && n && n !== document.body; i++, n = n.parentElement) {
      const prev = n.previousElementSibling;
      if (!prev || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(prev.tagName) || prev.querySelector('input,select,textarea')) continue;
      const txt = spacedText(prev);
      // skip empty blocks and the widget's own placeholder ("Select...", "Choose", "Search")
      if (txt && txt.length < 300 && !(txt.length <= 20 && /^(select|choose|search|pick|--|\.\.\.)/i.test(txt))) return [txt];
    }
    return [];
  }

  // Up to `max` text blocks above a control (heading + instruction line), nearest first. Stops at the previous
  // field, so text from another question is never included. Used to group checkboxes/radios and name the question.
  function ancestorLabelsMulti(el, max = 3) {
    const out = [];
    let n = el;
    for (let i = 0; i < 7 && n && n !== document.body && out.length < max; i++, n = n.parentElement) {
      for (let p = n.previousElementSibling; p && out.length < max; p = p.previousElementSibling) {
        const ins = p.matches('input,select,textarea') ? [p] : [...p.querySelectorAll('input,select,textarea')];
        if (ins.length && ins.every(i => el.name && i.type === el.type && i.name === el.name)) continue; // same group: look past it
        if (ins.length || p.tagName === 'BUTTON') break;
        const txt = spacedText(p);
        if (txt && txt.length < 300 && !(txt.length <= 20 && /^(select|choose|search|pick|--|\.\.\.)/i.test(txt)) && !out.includes(txt)) out.push(txt);
      }
    }
    return out;
  }

  function labelSources(el) {
    const out = [];
    const aria = el.getAttribute('aria-label'); if (aria) out.push(aria);
    const lb = el.getAttribute('aria-labelledby');
    if (lb) out.push(lb.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
    if (el.labels) for (const l of el.labels) out.push(l.textContent);
    const wrap = el.closest('label'); if (wrap) out.push(wrap.textContent);
    out.push(el.placeholder || '');
    const lg = el.closest('fieldset')?.querySelector('legend'); if (lg) out.push(lg.textContent);
    const c = el.parentElement?.closest('div');
    const near = c && c.querySelector('label, legend, [class*=label]');
    if (near) out.push(near.textContent);
    out.push(...ancestorLabels(el));
    out.push(el.name || '', el.id || '', el.getAttribute('data-qa') || '');
    out.push(...helperAfter(el));   // last, so it only decides when nothing above matched
    return out.map(norm).filter(Boolean);
  }

  // Instructions placed under the box ("Please enter your full name and today's date to signify your electronic
  // signature"). Stops at the next field or label, so the next question's text is never picked up.
  function helperAfter(el) {
    const out = [];
    const d = el.getAttribute('aria-describedby');
    if (d) out.push(d.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
    let n = el;
    for (let i = 0; i < 3 && n && n !== document.body; i++, n = n.parentElement) {
      const nx = n.nextElementSibling;
      if (!nx) continue;
      if (/^(INPUT|SELECT|TEXTAREA|BUTTON|LABEL)$/.test(nx.tagName) || nx.querySelector('input,select,textarea,button,label')) break;
      const t = spacedText(nx);
      if (t && t.length < 250 && !/[?*]\s*$/.test(t)) { out.push(t); break; }
    }
    return out;
  }

  // Electronic signature boxes: strong wording anywhere around the field, or the field's question is itself a long
  // certification paragraph ("I certify that the facts ... are true and complete"). Text boxes only.
  const SIGNATURE_RE = /signature|\be\s*sign|\bsignify|\bsign (here|below)|type your (full |legal )*name (here|below|to sign)/;
  const CERTIFY_RE = /\b(i|hereby) certify\b|\bi attest\b|true and (complete|correct)/;
  function signatureKey(el, sources) {
    if (el.tagName === 'SELECT' || isCombo(el)) return null;
    if (el.tagName === 'INPUT' && !['text', 'search', ''].includes(el.type)) return null;
    // the separate short "Date" / "Today's date" box next to a signature stays a date
    if (sources.some(s => wc(s) <= 4 && /today'?s date|date signed|signature date|^date$/.test(s))) return null;
    const strong = sources.some(s => SIGNATURE_RE.test(s));
    const certify = sources.some(s => CERTIFY_RE.test(s) && wc(s) > 15);
    if (!strong && !certify) return null;
    return sources.some(s => SIGNATURE_RE.test(s) && /\bdate\b/.test(s)) ? 'signatureWithDate' : 'signature';
  }

  // Words like "state", "city", "country" show up inside long sentences all the time ("...please state the employee's
  // name", "...the country your employer is in"). For those fields the question must be short to count as asking for them.
  const wc = t => (t || '').split(/\s+/).filter(Boolean).length;
  const GENERIC_KEYS = new Set(['state', 'city', 'country', 'address', 'zip', 'school', 'degree', 'major']);
  const STATE_VERB = /\bstate\s+(the|your|why|how|if|any|that|whether|what|a|an|reason|name|briefly)\b/;

  function keyFromSources(sources) {
    for (const s of sources) for (const [k, re, only] of RULES) if (re.test(s) && !((GENERIC_KEYS.has(k) || only === 'short') && wc(s) > 8)) return k;
    return null;
  }

  // Like keyFromSources, but for text that may contain several questions (a card with gender AND race):
  // the topic mentioned LAST, i.e. nearest to the options, wins instead of the first rule in the list.
  function keyFromGroupSources(sources) {
    for (const s of sources) {
      let best = null, at = -1;
      for (const [k, re, only] of RULES) {
        const m = re.exec(s);
        if (m && m.index > at && !((GENERIC_KEYS.has(k) || only === 'short') && wc(s) > 8)) { best = k; at = m.index; }
      }
      if (best) return best;
    }
    return null;
  }

  function matchKey(el) {
    const ac = (el.getAttribute('autocomplete') || '').split(' ').pop();
    if (AUTO[ac]) return AUTO[ac];
    return keyFromSources(labelSources(el));
  }

  // ---------- option matching ----------
  const mn = s => norm(s).replace(/['’.]/g, '');
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasWord = (text, w) => new RegExp('(^|[^a-z0-9])' + esc(w) + '(?![a-z0-9])').test(text);
  const startsWord = (text, w) => new RegExp('^' + esc(w) + '(?![a-z0-9])').test(text);
  const STOP = new Set(['of', 'the', 'and', 'in', 'a', 'an', 'to', 'for', 'i', 'am', 'is', 'are', 'do', 'does', 'did',
    'my', 'me', 'or', 'as', 'that', 'this', 'it', 'one', 'had', 'been', 'was', 'be']);
  const NEG = new Set(['no', 'not', 'dont', 'never', 'none', 'without', 'neither', 'nor', 'cannot', 'cant', 'isnt', 'arent', 'wont']);
  const stem = w => w.length > 3 ? w.replace(/ies$/, 'y').replace(/s$/, '') : w;   // disabilities -> disability
  const toks = s => mn(s).split(/[^a-z0-9+]+/).filter(w => w && !STOP.has(w)).map(stem);
  const isNeg = s => mn(s).split(/[^a-z0-9]+/).some(w => NEG.has(w));              // "not a veteran" vs "a veteran"
  const ALIASES = [
    ['united states', 'united states of america', 'usa', 'us', 'america'],
    ['united kingdom', 'uk', 'great britain', 'britain', 'england'],
    ['yes', 'y'], ['no', 'n'],
    ['masters', 'master', 'master of science', 'master of arts', 'ms', 'msc', 'ma'],
    ['bachelors', 'bachelor', 'bachelor of science', 'bachelor of arts', 'bs', 'bsc', 'ba'],
    ['phd', 'doctorate', 'doctor of philosophy'],
    ['female', 'woman', 'women', 'f'],
    ['male', 'man', 'men', 'm'],
    ['non binary', 'nonbinary', 'genderqueer', 'gender non conforming', 'gender nonconforming']
  ];
  const expand = a => [a, ...((ALIASES.find(g => g.includes(a)) || []).filter(x => x !== a))];
  let HINT = []; // variants of the user's country, used to break ties (e.g. many "+1" countries)

  const DECLINE_ANS = /decline|prefer not|rather not|choose not|do not wish|dont wish|do not want|dont want|not to (say|answer|disclose|identify)/;
  const DECLINE_OPT = /decline|prefer not|rather not|choose not|not wish|dont wish|do not want|dont want|not to (say|answer|disclose|identify)|not (want|wish) to/;

  // A Yes/No answer against options that are full sentences with no "Yes" in them:
  //   "I am willing to relocate..." / "I am not willing to relocate..." / "I already reside near a Lyft office..."
  // Keep options with the same polarity (not/no/never), then narrow by topic. Only one clear winner is used.
  const TOPIC = { relocate: /relocat|move|willing/, sponsorship: /sponsor|visa/, authorized: /authori[sz]|eligib|legally|right to work/ };
  const LOCAL_OPT = /\b(already|currently) (reside|live|located|based)|\blocal\b|\bcommut/;
  function ynFallback(opts, a0, info) {
    const yes = /^(yes|y|true)$/.test(a0), no = /^(no|n|false)$/.test(a0);
    if (!yes && !no) return null;
    let pool = opts.filter(o => { const t = mn(o.text); return t && !PLACEHOLDER_RE.test(o.text.trim()) && !DECLINE_OPT.test(t) && isNeg(o.text) === no; });
    if (info.key === 'relocate' && yes && pool.length > 1) {
      // "I already live near the office" only if the question names the user's own city
      const local = pool.filter(o => LOCAL_OPT.test(mn(o.text)));
      const here = !!(info.city && info.question && hasWord(info.question, mn(info.city)));
      const narrowed = here ? local : pool.filter(o => !local.includes(o));
      if (narrowed.length) pool = narrowed;
    }
    const re = TOPIC[info.key];
    if (re && pool.length > 1) { const t = pool.filter(o => re.test(mn(o.text))); if (t.length) pool = t; }
    return pool.length === 1 ? pool[0] : null;
  }

  // US territories start with or contain "United States" / "U.S." but are never meant unless the answer names them.
  const TERRITORY_RE = /minor outlying|virgin islands/;
  // "United States of America (+1)", "+1 United States" -> country name and dial code separately
  const DIAL_RE = /\+\s*\d[\d\s-]*/;
  const dialOf = s => ((s || '').match(DIAL_RE) || [''])[0].replace(/\D/g, '');
  const countryOf = s => mn((s || '').replace(DIAL_RE, ' ').replace(/[^\p{L}\s.'’-]/gu, ' '));
  // Phone country code: compare country names exactly, because many countries share a code such as +1.
  // Names come from the answer itself ("+1 // United States (+1)"), else from the profile Country.
  function pickDial(opts, alts) {
    const own = alts.map(countryOf).filter(Boolean);
    const names = new Set(own.length ? own.flatMap(expand) : HINT);
    const code = alts.map(dialOf).find(Boolean);
    return opts.find(o => names.has(countryOf(o.text)) && (!dialOf(o.text) || !code || dialOf(o.text) === code)) || null;
  }

  function pickOne(opts, ans, info = {}) {
    const a0 = mn(ans); if (!a0) return null;
    if (!TERRITORY_RE.test(a0)) opts = opts.filter(o => !TERRITORY_RE.test(mn(o.text)));
    const t = o => mn(o.text);
    if (DECLINE_ANS.test(a0)) return opts.find(o => DECLINE_OPT.test(t(o))) || null;

    const neg = isNeg(a0);
    const variants = expand(a0);
    const tiers = [
      (a, o) => t(o) === a,
      (a, o) => startsWord(t(o), a),
      (a, o) => a.length > 1 && hasWord(t(o), a),
      (a, o) => t(o).length > 2 && hasWord(a, t(o))
    ];
    for (const tier of tiers) {
      const hits = opts.filter(o => variants.some(a => tier(a, o)));
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) {
        // "Veteran" must not pick "I am NOT a veteran": prefer options with the same polarity
        const same = hits.filter(o => isNeg(o.text) === neg);
        const pool = same.length ? same : hits;
        const hinted = pool.find(o => HINT.some(h => hasWord(t(o), h)));
        // a bare "+1" that fits several named countries is a guess: skip it
        if (!hinted && /^\+\d+$/.test(a0) && pool.some(o => countryOf(o.text))) return null;
        return hinted || pool[0];
      }
    }
    // Last resort: shared meaningful words (plurals ignored), same yes/no polarity, one clear winner.
    // "Do not have disabilities" -> "No, I do not have a disability and have not had one in the past"
    const A = new Set(toks(a0).filter(w => !NEG.has(w)));
    if (!A.size) return ynFallback(opts, a0, info);
    let best = null, bestC = 0, bestP = 0, tie = false;
    for (const o of opts) {
      if (isNeg(o.text) !== neg) continue;
      const O = new Set(toks(o.text)); if (!O.size) continue;
      const inter = [...A].filter(w => O.has(w)).length; if (!inter) continue;
      const c = inter / A.size, p = inter / O.size;
      if (c > bestC || (c === bestC && p > bestP)) { best = o; bestC = c; bestP = p; tie = false; }
      else if (c === bestC && p === bestP) tie = true;
    }
    return bestC >= 0.6 && !tie ? best : ynFallback(opts, a0, info);
  }

  // Alternatives are separated by " // " WITH spaces, so URLs (https://...) are never cut apart.
  const ALT_SEP = /\s+\/\/\s+/;
  // "Female // Woman": try each alternative in order, first one that matches wins
  function pick(opts, ans, info) {
    const alts = String(ans).split(ALT_SEP);
    if (alts.some(a => /\+\d/.test(a))) { const m = pickDial(opts, alts); if (m) return m; }
    for (const alt of alts) {
      const m = pickOne(opts, alt.trim(), info);
      if (m) return m;
    }
    return null;
  }
  const firstAlt = ans => String(ans).split(ALT_SEP)[0].trim();

  function setValue(el, val) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function mark(el, ai) {
    el.style.boxShadow = `0 0 0 2px ${ai ? '#7c3aed' : '#16a34a'}`;
    el.title = ai ? 'AI-drafted: please review and edit' : 'Filled by Application Filler';
  }

  const today = () => new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  const fullNameOf = p => [p.firstName, p.lastName].filter(Boolean).join(' ');
  const valueFor = (key, p) =>
    key === 'fullName' || key === 'signature' ? fullNameOf(p)
    : key === 'signatureWithDate' ? (fullNameOf(p) ? fullNameOf(p) + ' ' + today() : '')
    : key === 'todayDate' ? today()
    : key === 'phoneCode' ? (p.phoneCode || ((p.phone || '').match(/^\+\d{1,3}/) || [''])[0])
    : (p[key] || '');

  // Keywords match whole words only ("city" must not match "ethnicity", "state" must not match "United States"),
  // and the most specific (longest) matching keyword wins, so a long question beats a one-word keyword.
  // The whole text of the left box counts as one phrase too, so questions that contain commas still work.
  // Punctuation is ignored on both sides: "Official?" must match "Official?A Government Official is...".
  const flat = s => norm(s).replace(/['’]/g, '').replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
  // Full question text, however long. Used only for custom answers: the built-in RULES would misfire on long paragraphs.
  function longSources(el) {
    const out = [];
    const lb = el.getAttribute('aria-labelledby');
    if (lb) out.push(lb.split(/\s+/).map(id => spacedText(document.getElementById(id))).join(' '));
    if (el.labels) for (const l of el.labels) out.push(spacedText(l));
    let n = el;
    for (let i = 0; i < 7 && n && n !== document.body; i++, n = n.parentElement) {
      const prev = n.previousElementSibling;
      if (!prev) continue;
      if (prev.matches('input,select,textarea,button') || prev.querySelector('input,select,textarea')) break;
      const t = spacedText(prev);
      if (t.length >= 300 && t.length < 3000) { out.push(t); break; }
    }
    return out;
  }

  function customAnswer(sources, answers, long = []) {
    const srcs = sources.map(flat).filter(Boolean);
    const hay = [...srcs, ...long.map(flat)].join(' | ');
    const short = srcs.slice(0, 4).filter(x => wc(x) <= 8);   // the label itself, not container text
    let best = null, bestLen = 0;
    for (const a of answers) {
      const q = a.q || '';
      for (const k of [flat(q), ...q.split(',').map(flat)]) {
        if (!k || k.length <= bestLen) continue;
        const generic = wc(k) <= 2;   // "State", "City", "Country": a whole short label, never a word in a sentence
        const hit = generic ? short.some(x => hasWord(x, k) && !(k === 'state' && STATE_VERB.test(x))) : hasWord(hay, k);
        if (hit) { best = a.a; bestLen = k.length; }
      }
    }
    return best;
  }

  const PLACEHOLDER_RE = /^(select|choose|please|pick|--|—|none$|\s*$)/i;
  function selectHasValue(el) {
    if (el.multiple) return el.selectedOptions.length > 0;
    const o = el.selectedOptions[0];
    if (!o || !el.value) return false;
    if (o.disabled || o.hidden) return false;
    return !PLACEHOLDER_RE.test(o.textContent.trim());
  }

  // A site often pre-fills "https:" / "https://" / "linkedin.com/in/" as a starting point. That is not an answer,
  // so such a field counts as empty (anything the person actually typed still counts as answered).
  const PREFIX_ONLY = /^(https?:?(\/\/?)?(www\.?)?|www\.?|(https?:\/\/)?(www\.)?(linkedin\.com(\/in)?|github\.com)\/?)$/i;
  const isEmptyish = v => { const t = (v || '').trim(); return !t || PREFIX_ONLY.test(t); };

  // ---------- native <select> ----------
  function fillSelect(el, ans, info) {
    const opts = [...el.options].map(o => ({ text: o.textContent, value: o.value, o }));
    if (el.multiple) {
      let any = false;
      for (const v of String(ans).split(SPLIT).filter(Boolean)) {
        const m = pick(opts, v); if (m) { m.o.selected = true; any = true; }
      }
      if (any) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
      return any;
    }
    const m = pick(opts, ans, info);
    if (!m) return false;
    setValue(el, m.value);
    return true;
  }

  // ---------- custom dropdowns (React-Select, Workday, ARIA comboboxes) ----------
  const fireMouse = (el, types) => types.forEach(t =>
    el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
  const clickFull = el => fireMouse(el, ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
  const pressKey = (el, k, code) => ['keydown', 'keyup'].forEach(t =>
    el.dispatchEvent(new KeyboardEvent(t, { key: k, code, keyCode: code === 'Escape' ? 27 : 40, bubbles: true, cancelable: true })));

  const OPTION_SEL = '[role="option"], [id*="-option-"], [class*="__option"], [class*="-option"], li[class*="option"]';

  // `stale`: options that were already on screen before this dropdown was opened (another field's menu that did not
  // close). They must never be used, or this field's answer gets clicked into the other field.
  function visibleOptions(combo, stale) {
    const owned = document.getElementById(combo.getAttribute('aria-controls') || combo.getAttribute('aria-owns') || '__none__');
    const scope = owned && owned.getClientRects().length ? owned : document;
    const all = [...scope.querySelectorAll(OPTION_SEL)].filter(n => n.getClientRects().length);
    return all.filter(n => !all.some(m => m !== n && n.contains(m))) // leaf-most only, not wrapper lists
      .filter(n => scope !== document || !stale || stale.get(n) !== n.textContent)
      .map(n => ({ text: n.textContent, value: n.textContent, n }));
  }

  async function waitOptions(combo, ms, stale) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const o = visibleOptions(combo, stale);
      if (o.length) return o;
      await sleep(100);
    }
    return [];
  }

  function comboHasValue(el) {
    if (el.tagName !== 'INPUT') return !/^(select|choose|please|--|\s*$)/i.test(el.textContent.trim());
    if (el.value) return true;
    const box = el.closest('[class*="control"], [class*="select"]') || el.parentElement;
    return !!(box && box.querySelector('[class*="single-value"], [class*="singleValue"], [class*="multi-value"]'));
  }

  let LAST_OPTS = [];   // options seen by the last dropdown attempt (for the console report)
  async function fillCombo(el, ans, info) {
    const isInput = el.tagName === 'INPUT';
    const stale = new Map(visibleOptions(el).map(o => [o.n, o.text]));
    el.focus();
    if (isInput) { clickFull(el); pressKey(el, 'ArrowDown', 'ArrowDown'); } else el.click();
    let opts = await waitOptions(el, 1500, stale);
    LAST_OPTS = opts.map(o => o.text.trim()).slice(0, 12);
    let m = pick(opts, ans, info);
    if (!m && isInput) {                       // type to filter long lists, then retry
      for (const alt of String(ans).split(ALT_SEP).slice(0, 5)) {   // each alternative, until one matches
        setValue(el, alt.trim());
        await sleep(400);
        opts = await waitOptions(el, 1200, stale);
        m = pick(opts, ans, info);
        if (m) break;
      }
    }
    if (m) { clickFull(m.n); await sleep(150); return true; }
    pressKey(el, 'Escape', 'Escape');
    if (isInput && el.value) setValue(el, '');
    return false;
  }

  // ---------- radios / checkboxes ----------
  const optionLabel = r =>
    r.labels?.[0]?.textContent || r.closest('label')?.textContent ||
    (r.tagName !== 'INPUT' ? r.textContent : r.parentElement?.textContent) || r.value || '';

  // textContent glues neighbouring elements together ("Race" + "White" -> "RaceWhite"); join text nodes with spaces instead
  const spacedText = n => {
    if (!n) return '';
    const out = [], w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    for (let x; (x = w.nextNode());) { const v = x.nodeValue.trim(); if (v) out.push(v); }
    return out.join(' ');
  };

  function groupSources(r) {
    const c = r.closest('fieldset,[role=radiogroup],[role=group]');
    const multi = ancestorLabelsMulti(r);
    const src = [];
    if (c) {
      const a = c.getAttribute('aria-label'); if (a) src.push(a);
      const lb = c.getAttribute('aria-labelledby');
      if (lb) src.push(lb.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
      const lg = c.querySelector('legend'); if (lg) src.push(lg.textContent);
      if (c.previousElementSibling) src.push(spacedText(c.previousElementSibling));
      src.push(spacedText(c).slice(0, 250));
      src.push(...multi);
    } else {
      src.push(...multi);
      const p = r.closest('div')?.parentElement;
      if (p) {
        // text before this group's first option, so the next/previous question in the same card is left out
        let t = spacedText(p);
        const first = spacedText(r.labels?.[0] || r.closest('label') || r.parentElement).trim();
        const i = first ? t.indexOf(first) : -1;
        const whole = t;
        if (i > 0) t = t.slice(0, i);
        src.push(t.slice(-250));
        // last resort: the topic may only appear in the option wording ("protected veteran", "disability")
        src.push(whole.slice(0, 250));
      }
    }
    return src.map(norm).filter(Boolean);
  }

  function groupBy(list, keyFn) {
    const m = new Map();
    list.forEach((el, i) => {
      const k = keyFn(el, i);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(el);
    });
    return [...m.values()];
  }

  async function setResume(input, resume) {
    const blob = await (await fetch(resume.dataUrl)).blob();
    const file = new File([blob], resume.name, { type: resume.type || blob.type });
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function toast(msg) {
    const d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;bottom:70px;right:20px;z-index:2147483647;background:#111827;color:#fff;padding:10px 14px;border-radius:8px;font:13px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.3);max-width:300px';
    document.documentElement.appendChild(d);
    setTimeout(() => d.remove(), 8000);
  }

  // ---------- one pass over the page ----------
  async function sweep(ctx) {
    const { profile, answers, settings, resume } = ctx;

    // Radio groups
    const radios = [...document.querySelectorAll('input[type=radio]:not([disabled])')].filter(looseVisible);
    for (const rs of groupBy(radios, (r, i) => r.name ? r.name + '|' + (r.form?.id || '') : 'solo' + i)) {
      if (ctx.tried.has(rs[0])) continue; ctx.tried.add(rs[0]);
      if (rs.some(r => r.checked)) continue; // answered radio group: leave it alone
      const src = groupSources(rs[0]);
      const custom = customAnswer(src, answers, longSources(rs[0].closest('fieldset,[role=radiogroup],[role=group]') || rs[0]));
      const rkey = custom == null ? keyFromGroupSources(src) : null;
      const ans = custom ?? (rkey ? valueFor(rkey, profile) : '');
      if (!ans) { ctx.unknown.push((src[0] || 'a radio question').slice(0, 40)); continue; }
      const m = pick(rs.map(r => ({ text: optionLabel(r), value: r.value, r })), ans, { key: rkey, question: src.join(' | '), city: profile.city });
      if (m) {
        m.r.click();
        if (!m.r.checked) (m.r.labels?.[0] || m.r.closest('label'))?.click(); // some sites only react to the label
        mark(m.r.parentElement || m.r); ctx.filled++;
      } else {
        ctx.missed.push((src[0] || 'a radio question').slice(0, 40));
        console.log('[Application Filler] no matching radio option', { question: src[0], looking_for: ans, options: rs.map(optionLabel).map(t => t.trim()) });
      }
    }

    // Checkbox groups (never unchecks anything)
    const cbs = [...document.querySelectorAll('input[type=checkbox]:not([disabled]), [role=checkbox]:not(input):not([aria-disabled=true])')]
      .filter(looseVisible);
    const cbGroupKey = (c, i) => {
      const fs = c.closest('fieldset,[role=group]'); if (fs) return fs;
      if (c.name) return c.name + '|' + (c.form?.id || '');
      // no fieldset/name (e.g. a two-column grid of boxes): boxes under the same question text form one group
      const sig = ancestorLabelsMulti(c).join('|');
      return sig ? 'ctx|' + sig : 'solo' + i;
    };
    for (const g of groupBy(cbs, cbGroupKey)) {
      if (ctx.tried.has(g[0])) continue; ctx.tried.add(g[0]);
      const labels = g.map(optionLabel);
      const hasFs = !!g[0].closest('fieldset,[role=group]');
      const src = g.length === 1 ? [norm(labels[0]), ...labelSources(g[0])]
        : hasFs ? groupSources(g[0])
        : [...ancestorLabelsMulti(g[0]).map(norm), ...groupSources(g[0])];
      let ans = customAnswer(src.concat(labels.map(norm)), answers);
      if (ans == null) { const k = g.length > 1 ? keyFromGroupSources(src) : keyFromSources(src); if (k) ans = valueFor(k, profile) || null; }

      let wanted = [];
      if (ans) {
        const vals = String(ans).split(SPLIT).filter(Boolean);
        if (g.length === 1) {
          if (vals.some(v => /^(yes|y|true|check|checked|agree|on|1)$/i.test(v))) wanted = [g[0]];
        } else {
          for (const v of vals) {
            const m = pick(g.map((c, i) => ({ text: labels[i], c })), v);
            if (m) wanted.push(m.c);
          }
        }
      } else if (settings.autoConsent) {
        wanted = g.filter((c, i) => { const t = norm(labels[i]); return CONSENT_RE.test(t) && !MARKETING_RE.test(t); });
      }
      if (ans && !wanted.length && g.length > 1) ctx.missed.push((src[0] || 'a checkbox question').slice(0, 40));
      for (const c of wanted) {
        if (!isChecked(c)) {
          c.click();
          if (c.type === 'checkbox' && !c.checked) (c.labels?.[0] || c.closest('label'))?.click(); // some sites only react to the label
          mark(c.parentElement || c); ctx.filled++;
        }
      }
    }

    // Text inputs, textareas, native selects, custom dropdowns, file inputs
    const els = [...document.querySelectorAll('input,textarea,select,[role="combobox"],[aria-haspopup="listbox"]')].filter(el => {
      if (el.disabled || (el.readOnly && !isCombo(el)) || el.getAttribute('aria-disabled') === 'true') return false;
      const combo = isCombo(el);
      if (!combo && el.tagName === 'INPUT' &&
        ['hidden', 'submit', 'button', 'image', 'reset', 'password', 'radio', 'checkbox'].includes(el.type)) return false;
      if (combo && el.tagName !== 'INPUT' && el.querySelector('input')) return false; // wrapper of an input combobox
      if (el.type === 'file') return true;
      return el.getClientRects().length > 0;
    });

    for (const el of els) {
      if (ctx.tried.has(el)) continue; ctx.tried.add(el);
      const sources = labelSources(el);

      if (el.type === 'file') {
        const hay = sources.join(' ');
        if (resume && /resume|\bcv\b|curriculum/.test(hay) && !/cover/.test(hay) && !el.files.length) {
          try { await setResume(el, resume); ctx.filled++; } catch (e) { /* ignore */ }
        }
        continue;
      }

      const combo = isCombo(el);
      const isSelect = el.tagName === 'SELECT';
      // Already answered: leave it alone
      const has = combo ? comboHasValue(el)
        : isSelect ? selectHasValue(el)
        : !isEmptyish(el.value);
      if (has) continue;

      const sig = signatureKey(el, sources);
      let ans = sig ? null : customAnswer(sources, answers, longSources(el));
      const key = sig || (ans == null ? matchKey(el) : null);
      if (ans == null && key) ans = valueFor(key, profile);
      const info = { key, question: sources.join(' | '), city: profile.city };

      if (ans) {
        let ok;
        if (combo) ok = await fillCombo(el, ans, info);
        else if (isSelect) ok = fillSelect(el, ans, info);
        else { setValue(el, firstAlt(ans)); ok = true; }
        if (ok) { mark(combo && el.tagName === 'INPUT' ? (el.closest('[class*="control"]') || el) : el, false); ctx.filled++; }
        else {
          ctx.missed.push((sources[0] || el.name || 'a dropdown').slice(0, 40));
          console.log('[Application Filler] no matching option', { question: sources[0], looking_for: ans,
            options: combo ? LAST_OPTS : [...el.options].map(o => o.textContent.trim()).slice(0, 12) });
        }
        continue;
      }
      if ((combo || isSelect) && !key) {   // a dropdown whose question we could not identify
        ctx.unknown.push((sources[0] || el.name || 'a dropdown').slice(0, 40));
        console.log('[Application Filler] could not tell what this dropdown asks', sources.slice(0, 4));
      }

      // Open-ended question with no stored answer -> optional AI draft
      const q = sources[0] || '';
      const looksOpen = el.tagName === 'TEXTAREA' || q.length > 40 || q.includes('?');
      if (!combo && !key && !isSelect && looksOpen && settings.aiEnabled && settings.apiKey && ctx.aiCalls < 8 && q) {
        ctx.aiCalls++;
        const r = await chrome.runtime.sendMessage({ type: 'AI_DRAFT', question: q, job: ctx.jobText });
        if (r && r.text && r.text.trim() !== 'NEEDS_INPUT') { setValue(el, r.text); mark(el, true); ctx.drafted++; }
      }
    }
  }

  async function fill() {
    const KEYS = ['profile', 'answers', 'settings', 'resume'];
    let store = await chrome.storage.local.get(KEYS);
    if (!store.profile || !Object.values(store.profile).some(Boolean)) {
      try { await chrome.runtime.sendMessage({ type: 'SEED' }); } catch (e) { /* ignore */ }
      store = await chrome.storage.local.get(KEYS);
    }
    const { answers = [], settings = {}, resume } = store;
    let profile = store.profile || {};
    // Older setups saved this as a custom answer ("part of LGBTQ+ community?"); use it for every wording of the question
    if (!profile.lgbtq) {
      const row = answers.find(a => /lgbt|\bqueer\b/i.test(a.q || ''));
      if (row) profile = { ...profile, lgbtq: row.a };
    }
    HINT = profile.country ? expand(mn(profile.country)) : [];
    const ctx = {
      profile, answers, settings, resume,
      jobText: (document.title + '\n' + (document.body?.innerText || '')).slice(0, 6000),
      filled: 0, drafted: 0, aiCalls: 0, missed: [], unknown: [], tried: new WeakSet()
    };
    await sweep(ctx);
    await sleep(600);
    await sweep(ctx); // second pass catches questions revealed by earlier answers

    if (ctx.filled + ctx.drafted + ctx.missed.length > 0 || window === window.top) {
      let msg = `Filled ${ctx.filled} field(s)`;
      if (ctx.drafted) msg += `, drafted ${ctx.drafted} with AI (purple)`;
      if (ctx.missed.length) msg += `. No matching option for: ${[...new Set(ctx.missed)].slice(0, 3).join(', ')}`;
      const unk = [...new Set(ctx.unknown)];
      if (unk.length) msg += `. Not sure what these ask (add a custom answer): ${unk.slice(0, 3).join(' | ')}${unk.length > 3 ? ' +' + (unk.length - 3) + ' more' : ''}`;
      toast(msg + '. Review everything, then submit yourself.');
    }
    return { filled: ctx.filled, drafted: ctx.drafted };
  }

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg.type === 'FILL') { fill().then(send).catch(e => send({ error: String(e) })); return true; }
  });

  // Floating button (top frame only, only when the page looks like a form)
  if (window === window.top) {
    let host = null, tries = 0;
    const looksLikeForm = () => {
      let hits = 0;
      document.querySelectorAll('input,textarea,select').forEach(el => {
        if (el.getClientRects().length && matchKey(el)) hits++;
      });
      return hits >= 3;
    };
    const timer = setInterval(() => {
      if (host || ++tries > 20) return clearInterval(timer);
      if (!looksLikeForm()) return;
      host = document.createElement('div');
      const root = host.attachShadow({ mode: 'closed' });
      root.innerHTML = `<button style="position:fixed;bottom:20px;right:20px;z-index:2147483647;background:#4f46e5;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:600 13px system-ui;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)">Fill application</button>`;
      root.querySelector('button').onclick = () => chrome.runtime.sendMessage({ type: 'FILL_TAB' });
      document.documentElement.appendChild(host);
    }, 3000);
  }
})();
