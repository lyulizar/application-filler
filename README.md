# Application Filler

A browser extension that fills job application forms from a profile you save once.
**It never submits anything.** You review the fields and click Submit yourself.

## Features
- Fills standard fields: name, contact info, links, work history, education, work authorization.
- Handles native and custom dropdowns (React-Select, Workday-style), radio groups, checkboxes and multi-selects.
- Matches by meaning: `+1` picks "+1 United States"; `Female // Woman` tries alternatives in order.
- Never overwrites a question that is already answered.
- Attaches your saved resume to resume/CV upload fields.
- Optional AI drafting of open-ended answers (off by default; uses only facts from your profile).

## Install
**Chrome / Edge:** open `chrome://extensions`, enable Developer mode, click Load unpacked, select this folder.

**Safari (macOS):** Safari > Settings > Developer > tick "Allow unsigned extensions", then "Add Temporary Extension..." and select this folder. Enable it under Settings > Extensions and choose "Always Allow on Every Website". Temporary extensions disappear when Safari quits, so repeat these steps each session.

## Use
1. Open the extension's Settings page and save your profile and custom answers.
2. Click **Export backup** and keep the `profile.json` somewhere safe. It is git-ignored here, so it will not be committed.
3. On an application page, click **Fill application** (or the toolbar button). Filled fields get a green outline; AI drafts get a purple one.

## Custom answers
Left box: keywords from the question. Right box: your answer.
- Dropdowns and radios: the option text, e.g. `LinkedIn`.
- Checkbox lists: `Python; SQL; Tableau`.
- Single checkbox: `Yes`.
- Alternatives: `Female // Woman` (tried in order; text boxes get the first).

## Privacy
Everything is stored locally in the browser. With AI drafting on, the question, page text and your profile are sent to the Anthropic API. The API key is never included in backups.

See `CLAUDE.md` for developer notes.
