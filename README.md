# AI Workflow Advisor

**Version 0.9.7 (Development)** — Stage 1: AI Workflow Advisor

## Getting Started

Open `index.html` in your browser, or serve the folder with a local dev server:

```bash
python3 -m http.server 8000
# or
npx serve .
```

## Architecture (V0.9)

| Module | File |
|--------|------|
| Platform Intelligence Database | `core/platformDatabase.js` |
| Platform Recommendation | `core/platformRecommendation.js` |
| Model Recommendation | `core/modelRecommendation.js` |
| Prompt Generation | `core/promptGeneration.js` |
| Iterative Prompt Support | `core/iterativePrompt.js` |
| Recommendation & Prompt UI | `js/recommendation-prompt-ui.js` |

See [V0.9-COMPLETION-REPORT.md](V0.9-COMPLETION-REPORT.md) for full V0.9 details.

## Testing

Run all tests:

```bash
node tests/run-all-tests.js
```

Run end-to-end V0.9 pipeline:

```bash
node tests/v0.9-e2e.test.js
```

## V0.9 Status

**V0.9 is complete.** Ready for V1.0 Workflow Recommendation Engine.
