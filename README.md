# Postroom · AI Social Media Agent

**What happens when a post goes through, but its confirmation never arrives?** Retrying the whole batch can publish the same message twice. Postroom keeps a receipt for each destination and stops on an uncertain result.

[Try the live demo](https://anhvu1107.github.io/ai-social-media-agent/) · [Watch the 15-second walkthrough](https://anhvu1107.github.io/ai-social-media-agent/docs/demo.mp4) · [See the recovery screen](docs/recovery.png)

![Postroom browser simulator with the image inbox, branded preview and three simulated destinations](docs/preview.png)

## Try it in under a minute

1. Choose a sample, edit the caption or switch the watermark off.
2. Leave **Simulate a lost receipt** enabled and select **Run simulation**.
3. The first destination succeeds. The second loses its receipt. The third stays queued.
4. Select **Confirm it arrived** and resume. Only the third destination receives an attempt. Reset the demo and try the other answer to see the retry path.
5. Export the JSON log and inspect the order of the transitions.

## What I built

This portfolio project adapts scheduling, delivery recovery and browser preflight checks from a desktop tool for a small workshop. The public version uses fictional products, procedural Canvas artwork and a simulated delivery adapter. It contains no account sessions or live publishing integration.

- **Image preparation** — The browser matches unambiguous product filenames against a sample catalog. Unknown images require a manual product selection. Branding and preview export happen in the browser.
- **Optional local AI** — A Node.js adapter can ask a local Ollama vision model to classify a product and suggest an opening line. The factual description comes from the catalog. Unknown categories require review. The hosted demo uses editable templates so visitors need no model or API key.
- **Scheduling** — A pure function computes the next Vietnam-time slot, skips occupied minutes and rolls over weekends. The demo runs on demand.
- **Delivery** — Each attempt writes a journal entry before calling the adapter. Unknown outcomes require a decision. A confirmed delivery or an item in moderation is excluded from retries.
- **Browser automation** — Playwright exercises the UI and a synthetic composer fixture. Preflight checks stop if an author link is missing or ambiguous, the account differs or attachments already exist.

## Architecture

```mermaid
flowchart LR
  A[Image inbox] --> B[Catalog match]
  V[Local vision CLI] -. suggestion for review .-> B
  B --> C[Canvas and editable copy]
  C --> D[Batch snapshot]
  D --> E[Write attempt]
  E --> F[Simulated destination]
  F --> G{Receipt}
  G -->|confirmed| H[Skip on retry]
  G -->|missing| I[Human review]
  I -->|arrived| H
  I -->|not delivered| E
```

| Area | Implementation |
| --- | --- |
| Delivery state machine | [Pipeline](lib/pipeline.js) and [progress reducer](lib/progress.js) |
| Time arithmetic | [Weekly slots](lib/slots.js) |
| Rendering | [Canvas artwork](lib/art.js) |
| Local inference | [Model adapter](lib/local-ai.cjs) and [CLI](scripts/suggest.cjs) |
| Browser checks | [Preflight guard](lib/guard.cjs) and [Playwright checks](scripts/check-browser.cjs) |
| Failure scenarios | [Node tests](test/pipeline.test.cjs) |

## Run locally

Open `index.html` in a modern browser. For development, use Node.js 20+ and Chrome.

```sh
npm ci
npm test
npm run test:ui
```

Set `BROWSER_PATH` to a Chromium executable if Chrome is installed in a custom location. The tests use synthetic data, block browser HTTP requests and mock the model endpoint.

To try the optional vision CLI, run Ollama with an installed local vision model. Substitute the exact model name shown by `ollama list` and a path to a sample image.

```sh
npm run suggest -- MODEL_NAME sample.png
```

The adapter sends the selected file only to the configured loopback endpoint at `127.0.0.1:11434`. It rejects remote model entries and HTTP redirects. Review every proposed draft. The CLI is separate from the hosted page.

## Trade-offs

The browser journal lives in memory until the page closes. An exported log includes the caption and synthetic destination IDs, but no image bytes. The test suite exercises restart recovery using a saved snapshot. A production deployment needs durable storage and its own authorization checks. A timeout alone cannot prove whether a remote service applied a request, so treating it as an automatic failure would be unsafe.
