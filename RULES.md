# QueryLens: Project Rules and Reference

Designed and built by **Akash B V**. This file explains what QueryLens is, how it behaves, and the rules for using, editing and deploying it.

---

## 1. What it is

QueryLens is an interactive website that teaches SQL by showing a query run. It is a static site (plain HTML, CSS and JavaScript) with no server, no database and no build step. All data in it is fictional.

| Item | Count |
|---|---|
| Lessons | 10 |
| Lesson steps | 42 |
| Challenges | 12 (5 easy, 4 medium, 3 hard) |
| Cheatsheet entries | 18 |
| Practice ideas | 7 |
| Sample tables | 3 (`products`, `customers`, `orders`) |

Lessons: 1 How apps talk to databases, 2 Choosing columns with SELECT, 3 Filtering rows with WHERE, 4 Sorting and limiting, 5 Counting and grouping, 6 More ways to filter, 7 Filtering groups with HAVING, 8 Joins: connecting tables, 9 LEFT JOIN: keep the unmatched, 10 Putting it all together.

---

## 2. Usage rules (license)

The full text is in `LICENSE`. In short:

1. Copyright 2026 Akash B V. All rights reserved.
2. Visitors may **view the project and run it in their browser for personal learning only**.
3. Nobody may copy, modify, redistribute, publish, or reuse any part of the code, lessons, design or visuals, in whole or in part, commercial or not, **without prior written permission** from Akash B V.
4. The software is provided "as is", without warranty.
5. Permission requests go to the contact email in `LICENSE`.

Notes:
- The license is a legal statement. It does **not** stop someone from viewing the page source or downloading the files, because any website's code is visible to its visitors.
- On GitHub, other users can view and fork a public repository within GitHub. That is a platform feature and does not allow republishing the work elsewhere.
- This is not legal advice. For serious disputes, consult a lawyer.

---

## 3. Features and how they behave

**Learn**
- Each step plays on a canvas with three areas: Database, Query result and App. The canvas can be dragged to pan, scrolled to zoom and double-clicked to fit; the corner controls do the same, plus Replay and Autoplay.
- When a step runs, a small query packet travels from the app to the database, the table is scanned, the rows the query uses light up and the rest fade. Copies of the used rows fly into their place in the result (several rows flying into one show grouping or a join), and each result row then flies into the app as a card, list item or number.
- Autoplay moves to the next step on its own after the animation and some reading time. It is off until the visitor presses play.
- With the system setting "reduce motion" on, everything appears at once with no movement.
- The panel on the right shows the step, a Next button naming the next step, the result set, the SQL with line numbers (lines new since the previous step are highlighted) and "How it ran", with a bar for the row count after each stage. A stepper under the canvas lists every step of the lesson.
- A **Listen** button reads the step aloud using the browser's built-in speech. The voice depends on the visitor's device and browser.
- A voice dropdown next to it lets the visitor choose. "Auto" prefers a female voice, guessed from the voice's name, because browsers do not say whether a voice is male or female. The choice is saved in the browser (`ql-voice`).

**Practice**
- Runs the visitor's own SQL on all three tables.
- Ctrl or Cmd + Enter runs the query. The last 6 queries are kept as history chips.

**Challenges**
- The visitor types SQL and it is checked automatically against a stored correct query.
- Column names and letter case are ignored. Numbers are compared to 2 decimal places.
- Where a challenge specifies an order, the row order must match as well.
- Each challenge has a hint and a "show answer" option.

**Search (command palette)**
- Opens with Cmd + K (Mac) or Ctrl + K (others), or `/` when not typing.
- Searches lessons, steps, cheatsheet entries, challenges and pages. Matches words, so misspellings are not corrected.
- Arrow keys move, Enter opens, Esc closes. "Recent" shows the last 4 lessons visited.

**Sound**
- A speaker button toggles sound effects. It is **off by default** and the choice is remembered.
- Sounds are generated in the browser. There are no audio files.
- Browsers block audio until the visitor has clicked something.

**Overview button**
- Opens a small card with the course summary, overall progress and shortcuts. Click again to close.

**Lens (SQL mentor)**
- The "Ask Lens" button (bottom right on every page) opens a chat panel. Lens is rule-based: it does not use an AI service and sends nothing over the network when you type.
- It checks the learner's query (Practice editor, or the challenge card they last clicked into), runs it on the engine and compares it with the challenge answer. On challenges it gives a nudge first, then the hint, then the answer (the answer unlocks after 2 tries or a second request).
- It explains SQL topics from a built-in list (about 75), including ones the editor cannot run (subqueries, UPDATE, INSERT, transactions, window functions…). Examples it can run come with a "Try it in Practice" button; the rest are shown as standard SQL and labelled as not runnable here.
- It refuses questions about how QueryLens is built, its source code, its files or where its data comes from, and attempts to override its rules. This only stops the chatbot answering: the site's files are still visible to anyone, as with every website (see section 2).
- Voice: replies can be read aloud (speaker button in the panel). Voice questions use the browser's speech recognition, and Lens asks for consent first because in Chrome and Edge the audio is sent to the browser vendor to be converted to text.

**Theme**
- Blue outline theme: cool paper (light) or navy charcoal (dark), blue accent, thick ink outlines with solid offset shadows on cards and rows. Follows the visitor's system light/dark setting until they use the toggle (saved in `ql-theme`). The theme styles are the "v6" section at the end of `styles.css`.
- A LinkedIn icon button in the header (and a link in the footer) opens Akash B V's LinkedIn profile in a new tab.

**Certificate**
- Unlocks only at **100%**: all 42 lesson steps visited and all 12 challenges solved.
- The learner types a name (2 to 40 characters). Three designs are available: Rosette, SQL Query, Modern.
- Download as PNG or PDF. Both are created in the browser and nothing is uploaded.
- It is **self-issued** and has no ID, no online verification and no accreditation.
- Anyone can type any name, and a learner who edits their browser storage could unlock it early. Treat it as a record of finishing the course, not as an official credential.

---

## 4. SQL the practice engine supports

QueryLens has its own mini SQL engine. It is a teaching tool, not a full database.

**Supported:** `SELECT`, `DISTINCT`, `FROM` with table aliases, `INNER JOIN`, `LEFT JOIN ... ON` (repeatable), qualified columns (`a.col`, `a.*`), `WHERE`, `GROUP BY` (several columns), `HAVING` (with aggregates), `ORDER BY` (several keys, aliases or column numbers), `LIMIT` and `OFFSET`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX` (including `COUNT(DISTINCT x)`), arithmetic `+ - * /`, `BETWEEN`, `IS [NOT] NULL`, `[NOT] LIKE`, `[NOT] IN`, `AND`, `OR`, `NOT`.

**Not supported:** subqueries, `UNION`, `CASE`, text and date functions, `RIGHT JOIN`, `FULL JOIN`, window functions, and `INSERT`, `UPDATE`, `DELETE`. Only a single `SELECT` statement is allowed.

**Behaviours that differ from most real databases:**
- Text comparison ignores upper and lower case.
- `/` is ordinary decimal division, not integer division.
- `AVG` is rounded to 2 decimals.
- A `SELECT` alias cannot be used inside `WHERE` or `HAVING`. This matches standard SQL, and the engine shows a hint.
- Comparing anything with `NULL` gives "unknown", so `= NULL` matches nothing. Use `IS NULL`.

**Testing done:** 105 queries were run through this engine and through SQLite on identical data. All 103 valid queries gave identical results. The other two were error cases.

---

## 5. Data and privacy rules

- There is **no server, no account and no analytics** in the project.
- The one exception to "nothing leaves the browser": Lens voice questions (only after the visitor allows them) go to the browser's speech service. Typed questions, queries and progress never leave the device.
- Progress is saved only in the visitor's own browser (`localStorage`), on that device. Clearing browser data erases it.
- Keys used: `ql-done`, `ql-chal`, `ql-cdraft`, `ql-draft`, `ql-hist`, `ql-recent`, `ql-theme`, `ql-sound`, `ql-voice`, `ql-certname`, `ql-certdate`, `ql-lens-voice`, `ql-lens-mic`.
- The site loads no external scripts, fonts or images. It uses system fonts.
- **Never put real company data into this project.** Every table and name inside is fictional, and it must stay that way, especially because the repository is public.

---

## 6. Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, header, search button, script loading |
| `styles.css` | All styling, light and dark mode |
| `engine.js` | The SQL engine: tokenizer, parser, executor |
| `lessons.js` | All content: tables, lessons, steps, challenges, cheatsheet |
| `app.js` | Pages, routing, the Learn layout, challenge checker, progress, certificate form |
| `stage.js` | The Learn canvas: pan and zoom, and the query animation (packet, scan, rows flying to the result and the app) |
| `search.js` | Cmd/Ctrl + K search palette |
| `sound.js` | Sound effects and the Listen voice |
| `certificate.js` | Draws the certificate and exports PNG and PDF |
| `mentor.js` | Lens, the SQL mentor chat: query checks, hints, topic answers, refusals, voice |
| `LICENSE` | Usage terms |
| `README.md` | Short project summary |
| `RULES.md` | This file |
| `.nojekyll` | Tells GitHub Pages to serve files as they are (hidden file, optional) |

---

## 7. Rules for editing

- **Add or change a lesson** in `lessons.js`. No other code needs to change.
- **Keep the data fictional** and keep `customers` 5 and 6 without orders, because the LEFT JOIN lessons depend on it.
- **After any change to SQL behaviour**, check the lesson queries and the 12 challenge reference answers still run and still pass.
- **Test locally** by opening `index.html` in a browser. Nothing needs installing.
- Keep the `LICENSE` file and the footer credit in place.
- If a challenge's result has ties, make its `ORDER BY` fully determined so the answer is not ambiguous.

---

## 8. Rules for deploying

**GitHub Pages (current plan)**
1. Public repository named `QueryLens`.
2. Upload the files from inside the folder (not the folder itself) with Add file, then Upload files, then Commit changes.
3. Settings, Pages, Deploy from a branch, `main`, `/ (root)`, Save.
4. The address is shown on the Pages settings page, likely `https://akash-bv.github.io/QueryLens/`. Use the exact address shown there.
5. To update later, upload the changed files again with the same names. Allow 1 to 2 minutes, then hard-refresh (Cmd + Shift + R on Mac).

Free GitHub Pages generally needs a public repository on a personal account. Check GitHub's current plans for details.

---

## 9. Known limits

- Single `SELECT` only and the feature list in section 4.
- Not tested on Safari or on phones for audio, speech and file downloads. Test those after deploying.
- Sound and voice cannot be heard by the developer's test tools, so volume and tone may need adjusting.
- Certificate has no verification and can be forged by editing browser data.
- Search matches words and does not fix spelling mistakes.
- On the Learn canvas the mouse wheel zooms instead of scrolling the page. On touch screens one finger pans the canvas and two fingers pinch to zoom, so the page scrolls only when you touch outside the canvas.
- On phones (canvas narrower than 640px) the canvas shows one zone at a time at a readable size: Database, Result or App. The camera follows the rows during the animation, and three buttons at the bottom left switch zones. The zoom buttons are hidden there.
- Progress does not sync between devices.
- Lens matches questions with patterns, so unusual wording can miss: it then says it is not sure and offers to copy the question for any AI chat. Voice questions need Chrome, Edge or Safari and an internet connection.

---

## 10. Quick checklist before sharing the link

- [ ] Open the live link and hard-refresh.
- [ ] Open lesson 8 (Joins) and click through all steps. Watch the rows fly from the tables into the result and the app.
- [ ] On the canvas: drag, scroll to zoom, double-click to fit, press Replay and Autoplay.
- [ ] Run a query in Practice and check "How it ran" appears.
- [ ] Open the Cmd/Ctrl + K search and open a result.
- [ ] Switch dark mode on and off.
- [ ] Turn sound on and run a query. Press Listen on a step.
- [ ] Check Progress shows the locked certificate box.
- [ ] Footer shows "designed & built by Akash B V", the LinkedIn link and the copyright line.
- [ ] The header LinkedIn button opens the profile in a new tab.
- [ ] Open Ask Lens: ask "what is a JOIN?", check a wrong challenge answer, and ask "show me the source code" (it should refuse).
- [ ] On a phone: all five tabs fit, the Overview box opens fully and scrolls.
