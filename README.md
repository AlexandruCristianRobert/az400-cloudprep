# CloudPrep for AZ-400

[Open the study app](https://alexandrucristianrobert.github.io/az400-cloudprep/)

An independent study companion for Designing and Implementing Microsoft DevOps Solutions. The [Microsoft study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400) lists the five domains, July 27, 2026 skills outline and February 1, 2027 retirement.

## A suggested study session

1. Open Practice. Start with a case study, such as **The stalled shipment**, or pick a topic and choose **Core** or **Challenge**.
2. Open that topic in the study path. Listen to the lesson, inspect the worked example and try the lab.
3. Use a simulation to try a decision, see its effect and change your approach. Explain the result to the voice coach.
4. Return for spaced review. A missed answer is due immediately. Correct responses extend the interval to 1, 3, 7, 14 and 30 days.
5. Periodically take a timed mock exam. Review flagged questions before submitting, then inspect the explanation for each missed answer.

The 40-question, 80-minute mock is a study format. It samples 5 questions on processes, 5 on source control, 21 on pipelines, 5 on security and 4 on instrumentation. Raw practice percentages are separate from Microsoft's scaled scores.

## What's included

- 321 original practice decisions across 19 topics. The custom builder offers 190 core questions and 95 challenges. Six illustrated cases contain another 36 decisions. Choose one or more answers, order steps or match related items.
- 18 interactive challenges in six [simulations](docs/practice.md#simulations). Manage a Kanban board, backport a fix, schedule a pipeline, control a canary release, assign Azure roles and query application telemetry. All use local sample data.
- [Twelve original illustrations](docs/practice-art.md), 179 evidence exhibits and 99 explanations tailored to specific incorrect case choices. Review links open the relevant documentation.
- 19 short lessons, 77 oral recall prompts, and 20 simulated labs with 1,025 exercises. Lab validators run locally. No Azure credentials are needed.
- Eight illustrated videos with synthetic English narration, MP3 audio, captions and transcripts. [Media production notes](scripts/media/README.md) and [artwork prompt](docs/artwork.md) are included.
- Kokoro Heart narrates the videos, study notes, coach prompts and quiz questions. Use Settings to adjust narration speed for lessons, coaching and practice.
- Bookmarks, a daily goal, local session history and an optional exam countdown. Domain progress shows the proportion of unique questions attempted. Accuracy uses the latest attempt for each question.

## Privacy and browser support

Progress is stored in this browser on this device using local storage. Clearing site data removes it. No account or API key is required. The site does not store recordings or voice transcripts. Speech recognition depends on browser support and may send audio to the browser provider. Use HTTPS or localhost, grant microphone access only if desired, and try Chrome or Edge. Typing works without voice access. Oral answers use keyword matching followed by self-assessment.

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

With Google Chrome installed, run `node tests/browser.mjs` after building to exercise the packaged site in a temporary browser context. Set `TEST_SITE` to an HTTPS base URL ending in a slash to run the same checks against a deployment.

The first development run or build downloads the pinned Kokoro ONNX model from GitHub and checks its SHA-256 digest. The file stays out of Git and is included in the Pages deployment. Run `node tests/speech-browser.mjs` after building to test the audio clips and on-device synthesis in Chrome.

Rendered assets and the generated question bank are checked in. To edit Practice, use the [authoring and test guide](docs/practice.md). Rebuild its data with `node scripts/build-practice.mjs`, then regenerate the voice data as described in that guide. Practice is built entirely from this repository.

To refresh only the separate Hands-on labs, run `node scripts/import.mjs "<path to AZ-400>"` with a trusted copy of the original project collection. That importer reads trainer paths and evaluates lab scripts. It cannot replace the Practice bank.

GitHub Actions runs tests and publishes the contents of `dist` to GitHub Pages on pushes to `main`. Relative URLs and hash navigation keep links usable at the repository subpath.
