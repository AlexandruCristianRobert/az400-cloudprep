# CloudPrep for AZ-400

[Open the study app](https://alexandrucristianrobert.github.io/az400-cloudprep/)

An independent study companion for Designing and Implementing Microsoft DevOps Solutions. The [Microsoft study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400) lists the five domains, July 27, 2026 skills outline and February 1, 2027 retirement.

## A suggested study session

1. Open [Today](https://alexandrucristianrobert.github.io/az400-cloudprep/#/study). Predict what will happen, change a requirement, then take the diagnostic. Flag guesses with **I’m unsure**.
2. Follow the worked example, solve a case, explain the decision from memory and try the independent check.
3. Use a workshop, a simulation or a hands-on lab to apply the rule. In the [condition editor](https://alexandrucristianrobert.github.io/az400-cloudprep/#/study/write/guard), write your own expression and trace a failed run.
4. Open Review on a later day. Try the decision again before checking the answer. Save the rule that would help you recognize a similar problem.
5. Rehearse with the timed mock. Use guided review to explain your mistakes, flags and guesses.

The [study path guide](docs/study-path.md) explains the 13-day schedule, time budgets, progress measures, research and model limits.

The 40-question, 80-minute mock is a study format. It samples 5 questions on processes, 5 on source control, 21 on pipelines, 5 on security and 4 on instrumentation. Raw practice percentages are separate from Microsoft's scaled scores.

## What's included

- 321 original practice decisions across 19 topics. The custom builder offers 190 core questions and 95 challenges. Six illustrated cases contain another 36 decisions. Choose one or more answers, order steps or match related items.
- 18 interactive challenges in six [simulations](docs/practice.md#simulations). Manage a Kanban board, backport a fix, schedule a pipeline, control a canary release, assign Azure roles and query application telemetry. All use local sample data.
- [Twelve original illustrations](docs/practice-art.md), 179 evidence exhibits and 99 explanations tailored to specific incorrect case choices. Review links open the relevant documentation.
- 19 illustrated walkthroughs, 57 guided case decisions, 77 oral recall prompts, eight guided workshops and four typed condition challenges. Each writing challenge checks 140 sample runs.
- 20 simulated labs with 1,025 exercises. Study materials link to 59 specific modules. Lab validators run locally. No Azure credentials are needed.
- Eight illustrated videos with synthetic English narration, MP3 audio, captions and transcripts. [Media production notes](scripts/media/README.md) and [artwork prompt](docs/artwork.md) are included.
- Kokoro Heart narrates the videos, study notes, coach prompts and quiz questions. Use Settings to adjust narration speed for lessons, coaching and practice.
- Bookmarks, a daily goal, local session history and an optional exam countdown. Domain progress shows the proportion of unique questions attempted. Accuracy uses the latest attempt for each question.

## Privacy and browser support

Progress is stored in this browser on this device using local storage. Clearing site data removes it. No account or API key is required. The site does not store recordings or voice transcripts. Speech recognition depends on browser support and may send audio to the browser provider. Use HTTPS or localhost, grant microphone access only if desired, and try Chrome or Edge. Typing works without voice access. Oral answers use keyword matching followed by self-assessment.

To move between browsers or site addresses, use **Settings → Export progress** and **Import progress**. The [transfer guide](docs/study-path.md#data-and-limits) lists what travels and what stays on the original site. The preview lets you check the merge before applying it.

On the first visit after upgrading Practice, the app carries over preferences, lesson progress, study days and voice coach recall. Older quiz attempts, bookmarks and unfinished quizzes stay in the original browser data. Their question IDs belong to the previous collection. The separate lab records keep their own keys.

The coach and lessons play prerecorded clips. The quiz reader generates audio on your device to follow the displayed choice order. Its first use downloads about 105 MB for the voice and runtime, with browser caching when available. It can take a few seconds to prepare each segment, depending on your device. If playback fails, the screen still shows the text and the app never substitutes a system voice.

## Development

Use Node.js 24 or later and npm.

```sh
npm ci
npm test
npm run dev
npm run build
npm run preview
```

With Google Chrome installed, run `node tests/browser.mjs` after building to exercise the packaged site in a temporary browser context. To check a deployment, set `TEST_SITE` to its HTTPS base URL ending in a slash. The browser, first-day and study-browser scripts support this option. Build the matching release locally first so the checks have the expected data.

For the study route, run these browser checks after building. Each opens an isolated Chrome context.

```sh
node tests/study-browser.mjs
node tests/first-day.mjs
node tests/study-rollover.mjs
node tests/learning-keyboard.mjs
node tests/debrief-browser.mjs
node tests/tab-progress.mjs
node tests/transfer-browser.mjs
```

For longer checks, `node tests/study-browser.mjs --listen --paced` plays the lesson and recall audio in full with estimated reading time. `node tests/first-day.mjs --live` takes three hours in real time. Both first-day checks use the December 18, 2026 schedule even if run on a different day. See [Practice](docs/practice.md#authoring) for the mock and quiz playback checks.

The first development run or build downloads the pinned Kokoro ONNX model from GitHub and checks its SHA-256 digest. The file stays out of Git and is included in the Pages deployment. Run `node tests/speech-browser.mjs` after building to test the audio clips and on-device synthesis in Chrome.

Rendered assets and the generated question bank are checked in. To edit Practice, use the [authoring and test guide](docs/practice.md). Rebuild its data with `node scripts/build-practice.mjs`, then regenerate the voice data as described in that guide. Practice is built entirely from this repository.

To refresh only the separate Hands-on labs, run `node scripts/import.mjs "<path to AZ-400>"` with a trusted copy of the original project collection. That importer reads trainer paths and evaluates lab scripts. It cannot replace the Practice bank.

GitHub Actions runs tests and publishes the contents of `dist` to GitHub Pages on pushes to `main`. Relative URLs and hash navigation keep links usable at the repository subpath.
