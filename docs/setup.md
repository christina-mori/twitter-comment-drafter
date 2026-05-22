# Setup

This project has two parts:

- `extension/`: Chrome MV3 extension
- `worker/`: Cloudflare Worker backend

The extension reads the current X/Twitter post. The Worker calls an OpenAI-compatible Responses API and returns three draft replies.

## Prerequisites

Prepare these before setup:

- A Cloudflare account
- Wrangler access to that Cloudflare account
- An API key for an OpenAI-compatible provider
- A custom `PLUGIN_BEARER_SECRET` that the extension will use to talk to your Worker

## Worker

### 1. Install dependencies

```powershell
cd worker
npm.cmd install
```

### 2. Authenticate Wrangler

Use whichever Cloudflare auth flow you prefer.

For Windows PowerShell, a common non-interactive option is:

```powershell
$env:CLOUDFLARE_API_TOKEN = "your-cloudflare-api-token"
$env:CLOUDFLARE_ACCOUNT_ID = "your-cloudflare-account-id"
```

Or log in with:

```powershell
npx.cmd wrangler login
```

You can verify access with:

```powershell
npx.cmd wrangler whoami
```

### 3. Configure Worker secrets

These values are stored in Cloudflare and should never be committed to git.

```powershell
npx.cmd wrangler secret put OPENAI_API_KEY
npx.cmd wrangler secret put PLUGIN_BEARER_SECRET
```

### 4. Configure provider settings

Edit [worker/wrangler.toml](../worker/wrangler.toml) and set:

- `OPENAI_BASE_URL`: your OpenAI-compatible API base URL
- `OPENAI_MODEL`: the model you want to use

Examples:

- Direct OpenAI: `https://api.openai.com`
- Compatible gateway/proxy: your provider's base URL

The Worker will append `/v1/responses` automatically if needed.

### 5. Deploy the Worker

```powershell
npm.cmd run deploy
```

After deploy, Cloudflare will give you a public Worker URL, typically something like:

```text
https://your-worker-name.your-subdomain.workers.dev
```

You will use that as the extension's `Backend URL`.

## Extension

### 1. Install dependencies

```powershell
cd extension
npm.cmd install
```

### 2. Build the extension

```powershell
npm.cmd run build
```

This produces the unpacked extension in:

```text
extension/dist/
```

### 3. Load it in Chrome

1. Open `chrome://extensions`
2. Turn on Developer Mode
3. Click "Load unpacked"
4. Select `extension/dist/`

## First Run

Open the extension settings page and fill in:

- `Backend URL`: the Worker URL from your Cloudflare deploy
- `Bearer Secret`: the same value you stored as `PLUGIN_BEARER_SECRET`

Optional settings:

- `Remember this secret`
- `Always end with a question`
- `Safer tone / Sharper tone`

Then:

1. Open an X/Twitter post detail page
2. Open the extension popup
3. Optionally enable visual mode for image-heavy posts
4. Generate three draft replies

## Notes

- This project is a drafting assistant, not an auto-posting tool
- `extension/dist/` is generated build output
- Keep all secrets out of the repository
