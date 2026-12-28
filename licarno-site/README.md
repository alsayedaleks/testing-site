# Licarno site and admin panel

Runs on Cloudflare Workers, free plan. Content is kept in a D1 database, photos and PDF files in Workers KV. Visitors see the site at `/`, staff open the panel at `/#admin`.

## First start

1. **Connect the repository.** In Cloudflare: Workers & Pages > `licarno-preview` > Settings > Builds > Connect. Root directory `licarno-site`, no build command, deploy command `npx wrangler deploy`. The Worker name must be exactly `licarno-preview`. The first deploy creates the database and the file store by itself.
2. **Domain.** `test-site-v1.com` is set under `routes` in wrangler.jsonc. It must be Active in the same Cloudflare account, or the deploy fails.
3. **Site password.** Settings > Variables and Secrets > Secret `SITE_PASSWORD`, 12 characters or more. Without it every address answers 503. Never commit it.
4. **Manager account.** Do this right after the deploy: open `/#admin`, choose a name, login and password, and enter the site password. This form works only while there are no accounts. It also saves the starting content.
5. **Staff.** Panel > Працівники > Додати працівника. Send the one-time link to that person; they choose their own password.
6. **Emails about requests.** In Cloudflare, turn on Email Service for the domain and verify each address that should receive letters. Then enter the addresses in the panel under Заявки and press «Надіслати пробний лист». The sender is `MAIL_FROM` in wrangler.jsonc. Requests are saved in the panel even when email is not set up.

## Later

- **Open the site to everyone:** set `PUBLIC` to `"true"` in wrangler.jsonc and deploy. Keep `SITE_PASSWORD` set.
- **`run_worker_first: true` must stay,** or files open without the password.
- **The manager forgot the password:** in the D1 console run `DELETE FROM sessions; DELETE FROM users;`, then repeat step 4 at once. Content stays, staff accounts and unfinished drafts have to be made again.
- **Limits:** PDF up to 24 MB. The free plan holds 1 GB of files and takes 1,000 uploads a day.

## Run on your computer

Put `SITE_PASSWORD=any-12-characters` in `.dev.vars`, then `npx wrangler dev`. Local data is separate from the live site.
