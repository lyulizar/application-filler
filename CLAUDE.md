# Application Filler

A browser extension (Manifest V3) that fills job application forms from a profile the user saves once.
Built for Safari on macOS (loaded as a temporary extension); also works in Chrome/Edge.

## Hard rules
- NEVER click Submit/Apply/Next or submit a form. The extension only fills fields; the user reviews and submits.
- Already-answered questions are never changed: text, selects, custom dropdowns, radio groups and file inputs that have a value are skipped. There is deliberately no overwrite setting. A field holding only a URL prefix the site pre-filled ("https:", "https://", "linkedin.com/in/") counts as empty.
- Never untick a checkbox. Never auto-tick marketing/newsletter/SMS/job-alert boxes.
- Consent/certification checkboxes are ticked only if the user enabled "autoConsent" in settings (off by default).
- AI drafting is optional and off by default. It must use only facts from the user's profile and return NEEDS_INPUT otherwise.

## Files
- manifest.json: MV3 manifest. content script runs on all http(s) pages, all frames.
- fields.js: PROFILE_FIELDS list shared by the options page and the content script.
- content.js: the filler. Label detection (RULES, AUTO), option matching (pick), native selects, custom ARIA/React-Select dropdowns (fillCombo), radio and checkbox groups, resume upload, two-pass sweep, floating "Fill application" button, toast.
- background.js: optional Anthropic API call for open-ended answers (AI_DRAFT).
- options.html / options.js: profile page, custom answers, resume upload, settings.
- popup.html / popup.js: toolbar popup with "Fill this page".

## Matching behavior (content.js: pick)
Tiers: exact, starts-with whole word, contains whole word, answer contains option, then word-overlap (only if there is one clear winner).
Aliases cover US/UK, Yes/No, degree names. The profile Country breaks ties (e.g. "+1" -> "+1 United States").
If nothing matches, the field is skipped and listed in the toast so the user can add a custom answer.

## Custom answers
Left box: comma-separated keywords found in the question (whole words only; the most specific/longest match wins; the whole box also counts as one phrase). Right box: the answer. These override everything else.
Alternatives: "Female // Woman" (separator is " // " WITH spaces, so URLs like https://x.com are never split) are tried in order for dropdowns/radios/checkboxes; text boxes use the first. Built-in synonyms exist for gender, countries, Yes/No and degrees (ALIASES in content.js).
Generic words (state, city, country, address, zip, school, degree, major) only count when the question is short (<= 8 words); see GENERIC_KEYS in content.js. So "please state the employee's name" is not the State field. Custom-answer keywords of 1-2 words follow the same rule.
Checkbox lists and multi-selects: separate choices with semicolons. Single checkbox: answer "Yes".

## Safari setup (macOS)
- Safari > Settings > Developer > tick "Allow unsigned extensions" (resets every time Safari quits).
- Click "Add Temporary Extension..." and select THIS folder (the one containing manifest.json).
- Safari > Settings > Extensions > tick Application Filler > "Always Allow on Every Website...".
- After editing code: Settings > Extensions > Application Filler > Reload, then refresh the page.
- Temporary extensions disappear when Safari quits; re-add the folder next session. Do not move or rename this folder without re-adding it.
- The Xcode project from safari-web-extension-converter is NOT needed for this workflow.

## Known limits / ideas
- Unusual custom dropdowns may not fill; add a rule in fillCombo/visibleOptions for that site.
- Multi-step forms may need another click on "Fill application" per step.
- Verify changes with `node --check content.js` and test on a real application page; there are no automated tests yet.
