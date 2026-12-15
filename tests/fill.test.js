const { JSDOM } = require('jsdom');
const fs = require('fs');
const dir = process.argv[2] || require("path").join(__dirname, "..");
const html = `<form>
<div class="f"><div class="box"><label for="emp">Current employer</label><input id="emp" type="text"></div></div>
<div class="f"><div class="box"><label for="sig">I certify that the facts set forth in this Application for Employment are true and complete to the best of my knowledge. I understand that if I am employed, false statements, omissions or misrepresentations may result in my dismissal. I authorize the Employer to make an investigation of any of the facts set forth in this application and release the Employer from any liability. The employer may contact any provided references. *</label><input id="sig" type="text"></div>
<p>Please enter your full name and today's date to signify your electronic signature for this statement.</p></div>
<div class="f"><label for="rel">This position is based in the United States. Do you currently reside in commutable proximity to a Lyft Office located in New York City or are you open to relocating?*</label>
<select id="rel"><option value="">Select...</option><option value="a">I am willing to relocate before starting employment.</option><option value="b">I am not willing to relocate before starting employment.</option><option value="c">I already reside near a Lyft office and I am able to work at a Lyft On-site Office.</option></select></div>
<div class="f"><label for="lg">Do you identify as a member of the LGBT2QIA+ community?</label>
<select id="lg"><option value="">Select...</option><option>Yes</option><option>No</option><option>I don't wish to answer</option></select></div>
<div class="f"><label for="gq">Gender</label><select id="gq"><option value="">Select...</option><option>Woman</option><option>Man</option><option>Genderqueer</option></select></div>
<div class="f"><label for="dt">Date</label><input id="dt" type="text"></div>
</form>`;
function run(profile, answers) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const w = dom.window;
  w.Element.prototype.getClientRects = function () { return [{}]; };
  let listener;
  w.chrome = { storage: { local: { get: async () => ({ profile, answers, settings: {} }) } },
    runtime: { onMessage: { addListener: f => listener = listener || f }, sendMessage: async () => ({}) } };
  w.eval(fs.readFileSync(dir + '/fields.js', 'utf8'));
  w.eval(fs.readFileSync(dir + '/content.js', 'utf8'));
  return new Promise(res => listener({ type: 'FILL' }, {}, () => {
    const $ = id => w.document.getElementById(id);
    const sel = id => $(id).selectedOptions[0]?.textContent;
    res({ employer: $('emp').value, signature: $('sig').value, relocate: sel('rel'), lgbtq: sel('lg'), gender: sel('gq'), date: $('dt').value });
  }));
}
(async () => {
  const base = { firstName: 'Liza', lastName: 'Y', currentCompany: 'Walmart', relocate: 'Yes', gender: 'Woman', city: 'Chicago' };
  console.log('A (Chicago, old LGBTQ custom row):', await run(base, [{ q: 'part of LGBTQ+ community?', a: "I don't wish to answer" }]));
  console.log('B (lives in NYC, relocate Yes):', await run({ ...base, city: 'New York City' }, []));
  console.log('C (relocate No):', await run({ ...base, relocate: 'No' }, []));
})();
