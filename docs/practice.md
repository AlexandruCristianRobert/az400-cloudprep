# Practice in CloudPrep

Open `#/practice` for case studies and custom sessions, or `#/practice/simulations` to experiment with live controls. You can try every activity without an Azure account. The examples, organizations and incident records are fictional.

## Choose a session

| Goal | Start here | What happens |
| --- | --- | --- |
| Check a concept | Custom practice → Core | Pick a domain, topic, focus area and response format. The available count updates as you filter. |
| Work from evidence | Custom practice → Challenge | Each of the 19 topics includes five questions with a table, chart, code sample or process diagram. |
| Follow an incident | Case studies | Six decisions share a brief. Expand the brief to check the original constraints as you go. |
| Change a system | Simulations | Run a local model. Try a change, inspect its consequences and use the hint if needed. |
| Revisit a mistake | Missed or Retry missed | Missed uses the latest result for each question. Retry missed replays errors from one particular session. |
| Test under time pressure | Mock exam | Answer 40 questions in 80 minutes with a review screen, flags and automatic submission at the deadline. |

**Unseen only** excludes questions with a practice record. Mixed sets prioritize unseen material and then earlier review dates. Case decisions stay in story order when you open their case. You can also bookmark or revisit individual decisions.

Answer choices shuffle on each new attempt. A multiple-choice answer must contain exactly the required choices. For ordering, select each step, then use the arrows to adjust its position. For matching, picking a value already assigned to another prompt swaps the two. A complete answer is required to check a self-paced question.

**Read aloud** plays the question, evidence summary and choices in displayed order. Keep the screen visible for code. **Say letters** fills the answer for review, leaving submission to you. For ordering and matching, say the letters in sequence. The first use of the narrator downloads about 105 MB for local playback. The optional microphone may use the browser provider’s speech service.

## Cases

| Title | Decisions |
| --- | --- |
| The stalled shipment | Repair a pipeline that shipped before a required check finished. Trace the approved artifact and interpret a canary result. |
| The ticketing hotfix | Move a single fix to the supported release, enforce finance review and keep a later logging patch intact. |
| The midnight slowdown | Read latency percentiles and parallel spans. Estimate the request failure rate from sampled telemetry. |
| The expiring credential | Replace a password, diagnose a failed trust exchange and separate deployment access from runtime access. |
| Drift at the wind farm | Share a Bicep module, validate site parameters and investigate an unexpected security change in a preview. |
| The launch backlog | Locate a growing queue, repair traceability and compare deployment failure rates before and after the change. |

## Simulations

Each simulation contains three challenges. Saving a draft or solving a challenge updates the local browser record. Resetting a challenge clears its draft and keeps credit for solving it. Simulation progress is tracked separately from quiz accuracy.

| Exercise | Route | Model and limits |
| --- | --- | --- |
| Unblock the delivery team | `#/practice/depot` | Each move advances a card or removes a blocker. A team agreement enforces work-in-progress limits. The final board rewards value delivered within a move budget. |
| Repair the release branch | `#/practice/circuit` | A fixed fork with a clean working tree supports selected cherry-picks, reverts and a merge. The model assumes no conflicts. No command reaches a shell or Git repository. |
| Beat the build deadline | `#/practice/factory` | Change agents, prerequisites and deployment gates. Durations are fixed. Each job requires one identical agent. The model calculates start and finish times, including indirect dependencies. |
| Control the canary | `#/practice/airfield` | Simulated traffic arrives in five-minute windows. Observe the candidate separately from the whole population. Expand, hold or roll back against the stated policy. |
| Set the right access | `#/practice/access` | The current identity’s grants combine down a fixed hierarchy. Check the effect on current containers and future descendants. The model shows blob data operations for three built-in roles. |
| Find the failing service | `#/practice/server` | A builder and an editable subset of KQL operate on 15 synthetic AppRequests rows. Expand the source rows to check the result against the samples. |

## Results and review

The mock draws 5, 5, 21, 5 and 4 questions from the five domains, in order of the [Microsoft study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400). The time limit and raw score are practice settings. They do not predict a scaled Microsoft exam score. Incomplete answers receive no credit. Leaving a question blank preserves its previous study record and does not add an attempted question to your daily goal. Leaving the session does not stop the clock. If the browser closes, the app checks the deadline when it opens again.

The review page prioritizes the topic with the most misses, breaking ties by the proportion missed. Use the suggested lesson, workshop or lab, then try up to five previously unseen questions. Guided review combines wrong answers, incomplete responses, flags and guesses. It saves your place without changing your score. A rule is saved only when you choose **Save rule**.

Self-paced checks count immediately. Mock answers count at submission. **I’m unsure** gives full credit for a correct answer and keeps the question for review. A miss is due immediately. Review samples familiar skills while retaining mistakes and uncertain answers. Correct answers on later due dates advance the intervals through 1, 3, 7, 14 and 30 days. See [how progress is measured](study-path.md#what-progress-means).

## Authoring

- The files in [practice](../practice/) define the questions. Topic IDs connect them with the existing study path. The app builds its bank independently of the original HTML quiz collection.
- Add stable IDs and write a question, response definition, explanation, optional exhibit and source key in [the authoring format](../practice/author.mjs). Put correct options first in the source. The browser shuffles positions and keeps the answer key separate from the displayed letters.
- Keep a case’s six decisions in order. Attach a specific explanation to each incorrect choice with `distractor(text, why)`. Positional responses show the expected order or correction for each row.
- Add source links to [references.json](../practice/references.json). Keep code and data in accessible exhibits. Cover illustrations and prompts are documented in [practice-art.md](practice-art.md).
- Simulation rules are pure functions in [simulations.mjs](../src/practice/simulations.mjs) and [workflows.mjs](../src/practice/workflows.mjs). Test accepted outcomes and plausible wrong paths independently of the controls.

Use the Python dependencies in the [narration guide](../scripts/media/README.md) for voice data. From the project root, run the following commands after changing the bank.

```sh
node scripts/build-practice.mjs
python -B scripts/media/quiz_voice.py --tokens-only
npm test
npm run build
node tests/browser.mjs
node tests/practice-browser.mjs
node tests/practice-journeys.mjs
node tests/simulations-browser.mjs
node tests/speech-browser.mjs
```

The Chrome tests use disposable profiles. To save screenshots, set `PRACTICE_SHOTS=1` for the practice or simulation browser test. The additional checks below play muted narration in real time. Run them individually to limit local CPU usage.

```sh
node tests/practice-narration.mjs
node tests/practice-narration.mjs --cases
node tests/realtime-mock.mjs
```

The narration checks cover one challenge per topic by default. Pass question IDs without the `cp-` prefix to select particular items. The endurance check uses the full 80-minute clock. Set `TEST_DIST` to a separate copy of the build to isolate either long check from subsequent builds.
