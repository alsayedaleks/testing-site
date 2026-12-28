# Licarno site prototype, password protected
Cloudflare Workers, free plan. Keep this repository private.
- Deploy: in Cloudflare, connect this repository to the existing Worker `licarno-preview` (Settings > Builds). No build command; deploy command `npx wrangler deploy`.
- Password: Worker Settings > Variables and Secrets > Secret `SITE_PASSWORD`, 12 characters or more. Without it every address answers 503. Never commit it.
- `run_worker_first: true` in wrangler.jsonc must stay, or files open without the password.
- Edits made in the prototype's admin panel stay in each visitor's browser.
