# Twitter Comment Drafter

A lightweight Chrome extension plus Cloudflare Worker starter for drafting better English replies on X/Twitter post detail pages.

This project is built for people who want to reply faster without sounding like a generic AI assistant. It reads the current post, sends the context to a Worker, and returns three candidate replies for manual review.

It is intentionally a **manual drafting assistant**, not an auto-posting bot.

## Why this exists

Most AI reply tools either:

- sound too polished and robotic
- push people toward generic engagement bait
- or skip the practical part of shipping a working extension + backend starter

This project focuses on a smaller, more useful goal:

> help a human reply faster while keeping the final judgment, edit, and publish step manual.

## What it does

- Works on X/Twitter post detail pages
- Drafts three English reply options
- Supports different reply angles:
  - concrete praise / resonance
  - fresh angle / nuance
  - light add-on or casual question
- Keeps the human in control: copy, edit, then post manually
- Optional visual-context mode for image-heavy posts

## What it does not do

- It does not auto-post replies
- It does not auto-fill the reply box
- It does not run bulk engagement workflows
- It does not try to imitate human behavior at scale

## Project structure

- `extension/`: Chrome MV3 extension source and build scripts
- `worker/`: Cloudflare Worker backend and tests
- `docs/setup.md`: setup and deployment notes
- `docs/open-source-checklist.md`: what to publish and how to push this repo

## How it works

1. The extension reads the current post from the page
2. It sends structured context to the Worker
3. The Worker calls an OpenAI-compatible Responses API
4. The extension shows three reply drafts in the popup

## Example reply angles

The default draft directions are:

- concrete praise / resonance
- fresh angle / nuance
- light add-on or casual question

The goal is to avoid replies that feel like:

- `cool`
- `great point`
- overly formal AI summaries
- generic engagement filler

## Screens and flow

Typical flow:

1. Open an X/Twitter post detail page
2. Open the extension popup
3. Optionally enable visual mode for image-heavy posts
4. Generate three draft replies
5. Copy one, edit if needed, and post manually

## Local development

### Worker

```powershell
cd worker
npm.cmd install
npm.cmd run test
npm.cmd run deploy
```

### Extension

```powershell
cd extension
npm.cmd install
npm.cmd run build
```

Then load `extension/dist/` as an unpacked extension in Chrome.

## Configuration

The Worker expects:

- an OpenAI-compatible API key
- a Worker-side bearer secret
- a base URL and model configured in `worker/wrangler.toml`

The extension expects:

- `Backend URL`
- `Bearer Secret`

Setup details are documented in [docs/setup.md](docs/setup.md).

## Safety notes

- This tool is a drafting assistant, not an auto-posting bot
- Secrets must stay out of the repo
- Build output in `extension/dist/` is generated and does not need to be committed

## Open source notes

- Public repo checklist: [docs/open-source-checklist.md](docs/open-source-checklist.md)
- License: [MIT](LICENSE)

## Before publishing

Read [docs/open-source-checklist.md](docs/open-source-checklist.md) before pushing this project to GitHub.
