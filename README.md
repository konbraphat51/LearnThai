# LearnThai

[日本語](README.ja.md)

LearnThai is a skill-based, adaptive Thai learning app for Japanese-speaking adults. It runs in desktop and mobile browsers (iOS Safari, Android Chrome) as an offline-capable PWA. Phones get a touch layout; wide screens get a sidebar layout and keyboard shortcuts (`1`–`9` answer, `Space` replay, `Enter` next).

Instead of drilling word lists in order, it keeps a separate estimate for each skill:

- tone and consonant perception (Beta posteriors per contrast)
- tone rules for reading (Bayesian Knowledge Tracing)
- vocabulary, tracked per direction: listen, read, speak and chunk (FSRS)

Each daily 15–30 minute session is planned from those estimates. It contains high-variability phonetic training (HVPT), spaced-repetition cards, a tone-rule engine with step-by-step explanations, and a graded reader. A biweekly built-in assessment and a complete event log support single-learner experiments.

**Live app:** https://konbraphat51.github.io/LearnThai/ (open it on a phone and use **Add to Home Screen**)

Design: [Docs/DesignSpec.md](Docs/DesignSpec.md) · Architecture: [Docs/Architecture.md](Docs/Architecture.md) · Content pipeline: [Docs/ContentPipeline.md](Docs/ContentPipeline.md)

> The bundled content pack is a **sample** (118 words). It was cross-checked automatically but has **not been reviewed by native speakers**. Audio uses the device's text-to-speech unless you build a pack with Azure TTS.

## Repository layout

| Path              | What                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Packages/Core`   | Pure TypeScript learning logic: learner model, tone rule engine, scheduler, generators. No DOM.                      |
| `Packages/Client` | Vue 3 PWA (Vite). The UI is in English by default, with Japanese localization.                                       |
| `Pipeline`        | Python (uv) offline content pipeline. It builds versioned content packs into `Packages/Client/public/ContentPacks/`. |
| `Content/Seeds`   | Hand-curated source data: lexicon, minimal pairs, texts, grammar, speakers.                                          |
| `Docs`            | Design and architecture documents.                                                                                   |

## Setup (first time)

Requirements: Node.js 20+ (22 recommended), pnpm 10, and Python 3.11+ with [uv](https://docs.astral.sh/uv/). Python is only needed to rebuild content.

```bash
git clone https://github.com/konbraphat51/LearnThai.git
cd LearnThai
pnpm install
pnpm dev            # http://localhost:5173
```

The repository already contains a built content pack, so the app runs without Python.

To rebuild content:

```bash
cd Pipeline
uv sync --all-extras
uv run learnthai build
```

To use cloud TTS or other keys, copy `.env.example` to `.env` and fill in the values.

### Testing on a phone

```bash
pnpm dev:phone      # HTTPS dev server on your LAN (self-signed certificate)
```

1. Open `https://<your-PC-IP>:5173` on the phone and accept the certificate warning. HTTPS is needed for the microphone and the service worker.
2. On Windows, allow Node.js through the firewall for private networks.
3. To install the app, use **Add to Home Screen** (iOS: Share menu; Android: browser menu).
4. If you hear no audio, install a Thai voice in the phone's text-to-speech settings, or build a pack with Azure TTS.

## Running (second time and later)

```bash
git pull
pnpm install        # only when dependencies changed
pnpm dev            # or: pnpm dev:phone
```

Learning data stays in the browser's IndexedDB on each device. To move it to another device, use **Settings → Export / Import log**.

## Deployment

Pushing to `main` runs `.github/workflows/DeployPages.yml`:

1. lint, test and build
2. deploy `Packages/Client/dist` to GitHub Pages

Pull requests run the same checks and build, without deploying. The build uses a relative base and hash routing, so it works under the `/<repo>/` subpath. Requirement: in repository Settings → Pages, set **Source** to **GitHub Actions**.

## Important commands

| Command                                                                    | Purpose                                                                                                        |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:phone`                                              | Dev server (local / LAN with HTTPS)                                                                            |
| `pnpm build`                                                               | Type-check and build every package (client → `Packages/Client/dist`)                                           |
| `pnpm test`                                                                | Unit and integration tests (Vitest)                                                                            |
| `pnpm typecheck` / `pnpm lint` / `pnpm format`                             | Static checks and Prettier                                                                                     |
| `pnpm e2e`                                                                 | Playwright responsive smoke test (iPhone/Pixel by touch, 1366×768 desktop by keyboard; run `pnpm build` first) |
| `uv run learnthai build [--version X] [--tts none\|azure]`                 | Build a content pack from `Content/Seeds` (run in `Pipeline/`)                                                 |
| `uv run learnthai check-tones`                                             | Print PyThaiNLP spelling-derived tones for review                                                              |
| `uv run learnthai segment "<thai text>"`                                   | Segment text; unknown words are marked with `?`                                                                |
| `uv run --extra analysis learnthai analyze <events.csv> --experiment <id>` | Compare experiment arms in an exported log                                                                     |
| `uv run pytest` / `uv run mypy Src` / `uv run ruff check`                  | Pipeline checks                                                                                                |

On Windows, the commands work as written in PowerShell. If Playwright has no browser yet, run `pnpm --filter @learnthai/client exec playwright install chromium` once.
