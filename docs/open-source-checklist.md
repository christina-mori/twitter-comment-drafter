# Open Source Checklist

Use this file before pushing the project to GitHub.

## What should be pushed

These files and folders are worth publishing:

- `README.md`
- `.gitignore`
- `package.json`
- `package-lock.json`
- `tsconfig.base.json`
- `extension/src/`
- `extension/scripts/`
- `extension/package.json`
- `extension/tsconfig.json`
- `worker/src/`
- `worker/tests/`
- `worker/package.json`
- `worker/tsconfig.json`
- `worker/wrangler.toml`
- `docs/setup.md`
- `docs/open-source-checklist.md`

## What should NOT be pushed

Keep these out of the public repo:

- `node_modules/`
- `extension/dist/` (generated build output)
- `worker/.wrangler/`
- any `.env` / `.dev.vars` files
- any API keys or bearer secrets
- `CLAUDE.md`
- `docs/tool-guide.md` (currently too tied to one local setup)
- `docs/superpowers/`

## Things to review before pushing

Check these manually:

1. No personal API keys in any file
2. No private Worker URL or private secrets in docs or screenshots
3. No absolute local paths in public docs
4. No company-internal wording you do not want to expose
5. No assets you do not have the right to open-source

## Suggested repo positioning

This project is easiest to share as:

> Chrome extension + Cloudflare Worker starter for drafting better X/Twitter replies

That makes it clear this is a reusable tool, not a full social-media automation platform.

## Suggested Git steps

If this folder is not already a git repo:

```powershell
cd twitter-comment-drafter
git init
git add .
git commit -m "Initial open source release"
```

Then connect it to GitHub:

```powershell
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

## Suggested first public repo contents

For a clean first push, keep it simple:

- source code
- tests
- build scripts
- setup doc
- README

You can add polished screenshots and a demo GIF in the next pass.

## Recommended next step

Before making the repo public, do one final pass for naming, screenshots, and wording.
