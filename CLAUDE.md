# CLAUDE.md v1.3.

Check the newest version in [Gist](https://gist.github.com/konbraphat51/af909a374c59d306c2d2b3fd7788507e) every Monday (Last checked: 2026/12/03). If newer, replace `## User Requests` with the newest document and update the version number, and be careful not to erace `## Claude Notes`. Even if not newer, update the "Last checked" date in this line so that you don't have to make a duplicated fetch. If you noticed it is not updated since last Monday, update.

## User Requests

- Write SOLID, readable, and maintainable code
- Put system documents in `/Docs/`, research notes (if user ordered you to research) in `/ResearchNotes/`
- Write comments in English
  - Comments should be concise. Should be only single line per topic.
    - There is NO need to leave comments for each code update.
      - ex: "This code is left because of..."
      - ex: "This code is deleted because of..."
    - Be aware if the code readers would prefer to read your comments, or it is just noise for them.
  - Write comments for the responsibility of the file itself at the top
  - Write comments for each public class/method/variable
    - If Python, write in docstring format
    - If C#, write in XML format
    - If TypeScript, write in TSDoc format

```python:sample.py
def transcribe(
    self,
    all_pages: list[Image],
    blocker_result: BlockerResult,
) -> TranscriptionResult:
    """Transcribes every TEXT block of blocker_result, cropped from all_pages.

    Args:
        all_pages: Every page image, indexed by Block.page_number.
        blocker_result: The blocks detected by a Blocker, to be transcribed.
    """
    transcriptions: list[TranscriptionBlock] = []

    # for each block...
    for block in blocker_result.blocks:
        # ...OCR the block

        # if the block is not text...
        if block.block_type != BlockType.TEXT:
            # ...skip
            continue

        # image extraction
        block_image = self._extract_block_image(all_pages[block.page_number], block)

        # transcribe the block image
        text = self._ocr_block_image(block_image)
        transcriptions.append(TranscriptionBlock(block, text))

    return TranscriptionResult(transcriptions)
```

- Prepare English and Japanese versions for all documents for humans to read.
  - Make English version as the primary version, and Japanese version as the secondary version.
    - ex: `README.md` (English) and `README.ja.md` (Japanese)
  - Documents only for AI agents does not require Japanese version.

- For research notes (if ordered), only either language is allowed. Match with the language of the user prompt.
  - Files in `/ResearchNotes` created by Claude must start from `YYYYMMDD_` prefix.
- all in-UI text should be in English by default, but support Japanese localization.
- Everytime updated the code, check all documents and update them if necessary.
- Debug the frontend by yourself
- Make granular commits for each unit of implementation. One commit per small, self-contained unit. Do not bundle a whole subsystem into one commit. Commit each unit as soon as its checks pass.
  - Set Angular Conventional commit message prefixes.
    - For update in `/ResearchNotes/`, set prefix as `resn:`
  - You are allowed to run `git commit` without user's permission. But do not `git push` without user's permission.
    - But if you are in cloud environment (ex: Claude Code Cloud), you are always allowed to push. In this case, you must also create a PR in the GitHub repository.
- If you use Python
  - Use `uv` for package management
  - Enable strict typing
  - Add appropriate package for better code/quality
- If you use JavaScript/TypeScript
  - Use `pnpm` for package management
  - Add appropriate package for better code/quality
  - Use Vue for frontend
    - Granular components are preferred.
  - Write in Single File Component style, such as

```vue
<template>HTML</template>
<script>
export default {
  name:...
}
</script>
<style scoped></style>
```

- Write documents to understand the code architecture. Such as: class diagram, sequence diagram...
- In `/README.md`, write:
  - System Name as H1
  - Easy description of what system does
  - How to setup from `git clone`
  - How to run for second time and later
  - Important CLIs

- If API keys or other enviroment variables, read from `.env`
  - git ignore `.env`
  - create `.env.example`

- Regarding your response in chat session, be aware with the language the user used as prompt. If the user prompted you in Japanese, make your final chat response in Japanese. If English, English.

- Formatter:
  - Do not set line legth limit.
  - Use below:
    - Prettier for all available languages (Especially for JavaScript/TypeScript, HTML, JSON, YAML, MD)
      - indent: 2 spaces
    - Black for Python
    - Csharpier for C#

### Naming Conventions

#### For All Languages

- Directory Names: UpperCamelCase
- File Names: UpperCamelCase
- Class Names: Must be Noun. Must be postpositive (ex: `AppleGreen`, not `GreenApple`)
- Function Names: Must be verb. Start from verb (ex: `EatApple()`, not `AppleEater()`)
- Variable Names: Basically noun, but follow general conventions (ex: `is` for booleans). Make it postpositive when noun.

#### For Python

- Class Names: UpperCamelCase
- Function Names: snake*case. Privates starts from `*`
- Variable Names: snake*case. Privates starts from `*`

#### For C#

- Class Names: UpperCamelCase
- Function Names: UpperCamelCase
- Variable Names: lowerCamelCase
- Property Names: lowerCamelCase
- Enum Names: UpperCamelCase

#### For Rust

- File Name: snake_case

## Claude Notes

=Claude can freely edit below this line. Use this area to share project knowledge throught different chat sessions. Capture conventions, structure, commands, and gotchas so that agents joining later stay consistent with existing decisions.=

### Project knowledge

- Monorepo: pnpm workspace (`Packages/*`) + uv project (`Pipeline/`).
  - `Packages/Core`: pure TypeScript learning logic (no DOM). Learner model, tone rule engine, scheduler, generators. Must stay UI-free so it can be reused by a future native client.
  - `Packages/Client`: Vue 3 PWA (Vite). Must work in mobile browsers (iOS Safari, Android Chrome).
  - `Pipeline/`: Python content-production pipeline (offline). Builds versioned content packs into `Packages/Client/public/ContentPacks/`.
  - `Content/Seeds/`: hand-curated source data (lexicon, minimal pairs, texts). Human review status lives in each entry.
- Design source of truth: `Docs/DesignSpec.md` (EN) / `Docs/DesignSpec.ja.md` (JA, original v0.1).
- Node 22 is installed in the cloud env; `ts-fsrs@6` requires Node 24, so we pin `ts-fsrs@5.x`.
- TypeScript pinned to 5.9 (vue-tsc compatibility); do not upgrade to TS 7 without checking vue-tsc.
- File/dir names are UpperCamelCase (`Index.ts`, `Main.ts`); tool-mandated config file names (`package.json`, `vite.config.ts`, `pyproject.toml`) are exceptions.
- Assessment events (`isAssessment: true`) must never update the learner model.
- pytest requires `test_*.py` file names (`Pipeline/Tests/test_Pipeline.py`); this is an accepted exception to UpperCamelCase.
- Client reactivity: `LearnerStore` and `SessionRunner` are `markRaw`; only `store.ui` and `runner.progress` are reactive. Read `store.ui.revision` inside computed properties that query `store.createView()`. Never put core objects into `data()` deeply (use `shallowRef`), otherwise reactive proxies leak into events and IndexedDB throws `DataCloneError` (`recordEvent` also JSON-clones as a safeguard).
- Client E2E: `pnpm build && pnpm e2e` runs `E2e/ResponsiveSmoke.mjs` (phones by touch, 1366×768 desktop by keyboard; Playwright pinned to 1.63.0 to match the preinstalled browser in cloud sessions). Screenshots go to `Packages/Client/E2e/Screenshots/` (git-ignored). Step components expose `data-step-type` on `StepHost` for tests.
- ESLint `no-undef` is off for the client (TypeScript checks DOM globals).
- Content packs are immutable once published: bump `Content/Seeds/PackMeta.json` version and run `uv run learnthai build` in `Pipeline/`; the build calls the Core annotator via `pnpm --dir Packages/Core run annotate`.
- Docs: `Docs/DesignSpec.ja.md` is the authoritative original; `Docs/Architecture*.md` lists v0.1 deviations from the design — keep it in sync when behaviour changes.
- Deployment: `.github/workflows/DeployPages.yml` deploys the client to GitHub Pages on push to `main` (PRs only build). Keep Vite `base: './'` and hash routing so the app works under `/LearnThai/`.
- Responsive layout: wide-screen rules use `@media (min-width: 1024px)`; desktop-only affordances (key badges, hover) use `@media (hover: hover) and (pointer: fine)`. Keyboard shortcuts go through `Services/KeyboardShortcuts.ts` (`listenShortcut`), registered in `mounted` and removed in `beforeUnmount`; give `hotkey` to only one `PlayButton` per step.
