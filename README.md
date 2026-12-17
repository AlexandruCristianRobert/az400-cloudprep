# CloudPrep for AZ-400

[Open the study app](https://alexandrucristianrobert.github.io/az400-cloudprep/)

An independent study companion for Designing and Implementing Microsoft DevOps Solutions. The [Microsoft study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400) lists the five domains, July 27, 2026 skills outline and February 1, 2027 retirement.

## A suggested study session

1. Start the dashboard practice set. Use the explanations to identify one concept to revisit.
2. Open that topic in the study path. Listen to the lesson, inspect the worked example and try the lab.
3. Explain your reasoning to the voice coach. Compare it with the spoken model answer and mark the prompt for review if needed.
4. Return for spaced review. A missed answer is due immediately. Correct responses extend the interval to 1, 3, 7, 14 and 30 days.
5. Periodically take a timed mock exam. Review flagged questions before submitting, then inspect the explanation for each missed answer.

The 40-question, 80-minute mock is a study format. It samples 5 questions on processes, 5 on source control, 21 on pipelines, 5 on security and 4 on instrumentation. Raw practice percentages are separate from Microsoft's scaled scores.

## What's included

- 1,900 practice questions from 19 quiz banks with shuffled choices, code examples and multi-select grading.
- 19 short lessons, 77 oral recall prompts, and 20 simulated labs with 1,025 exercises. Lab validators run locally. No Azure credentials are needed.
- Eight illustrated videos with synthetic English narration, MP3 audio, captions and transcripts. [Media production notes](scripts/media/README.md) and [artwork prompt](docs/artwork.md) are included.
- Kokoro Heart narrates the videos, study notes, coach prompts and quiz questions. Use Settings to adjust narration speed for lessons, coaching and practice.
- Bookmarks, a daily goal, local session history and an optional exam countdown. Domain progress shows the proportion of unique questions attempted. Accuracy uses the latest attempt for each question.

## Privacy and browser support

Progress is stored in this browser on this device using local storage. Clearing site data removes it. No account or API key is required. The site does not store recordings or voice transcripts. Speech recognition depends on browser support and may send audio to the browser provider. Use HTTPS or localhost, grant microphone access only if desired, and try Chrome or Edge. Typing works without voice access. Oral answers use keyword matching followed by self-assessment.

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

Rendered assets and the question bank are checked in. To rebuild the bank and labs from a trusted copy of the original project collection, run `node scripts/import.mjs "<path to AZ-400>"`. The importer executes JavaScript from the original HTML. Only use sources you trust.

GitHub Actions runs tests and publishes the contents of `dist` to GitHub Pages on pushes to `main`. Relative URLs and hash navigation keep links usable at the repository subpath.
