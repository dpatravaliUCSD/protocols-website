# Session README - 2026-11-30

This file records the shared-password protection setup for the Quarto protocols website at <https://protocols-website.pages.dev/>.

## Repository changes confirmed

- Added `scripts/cloudflare-worker.js`, which checks HTTP Basic Authentication before serving website assets.
- Updated `.github/workflows/publish.yml` to copy that script to `_site/_worker.js` after rendering and before publishing.
- Changed `website.site-url` in `_quarto.yml` from the GitHub Pages address to `https://protocols-website.pages.dev/`.
- The website uses Quarto. No MkDocs configuration or references were found during this session's repository search.

These changes are present locally. A successful push, Cloudflare deployment, and browser authentication test have not been verified in this session.

## How shared-password protection works

Every visitor uses the username `Goldrath Lab` (case-sensitive, including the space) and the same shared password. The browser displays its built-in username/password prompt; email codes and individual Cloudflare Access accounts are not required for this approach.

`scripts/cloudflare-worker.js` is the source file. The deployed `_worker.js` is a Cloudflare Pages Function in advanced mode, which handles requests before forwarding authorized requests to `env.ASSETS.fetch(request)`.

The implementation:

- Reads the password from the Cloudflare runtime secret `env.SITE_PASSWORD`.
- Returns HTTP 401 for missing, malformed, or incorrect credentials.
- Returns HTTP 503 if `SITE_PASSWORD` is missing or empty, keeping content inaccessible.
- Compares SHA-256 credential digests with `crypto.subtle.timingSafeEqual`.
- Sets `Cache-Control: private, no-store` on authenticated asset responses.

Use HTTPS for Basic Authentication. Keep the actual password out of source files, GitHub commits, README files, and chat messages. This document contains no password.

## Publishing workflow

```text
Push source changes to main
  -> GitHub Actions installs Quarto and renders the project into _site
  -> Workflow copies scripts/cloudflare-worker.js to _site/_worker.js
  -> Workflow publishes _site to the cf-pages branch
  -> Cloudflare Pages deploys cf-pages, including the authentication Function
```

The added workflow step belongs between **Render Quarto Project** and **Deploy**:

```yaml
      - name: Render Quarto Project
        uses: quarto-dev/quarto-actions/render@v2
        with:
          path: .

      - name: Add shared-password protection
        run: cp scripts/cloudflare-worker.js _site/_worker.js

      - name: Deploy
        uses: peaceiris/actions-gh-pages@v4
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_branch: cf-pages
          publish_dir: _site
```

Continue pushing source changes to `main`; do not edit generated files on `cf-pages` directly. Running `quarto render` locally does not run the GitHub Actions copy step or activate Cloudflare authentication.

For the existing publishing workflow, the intended Cloudflare Pages Git integration settings are:

| Setting | Value |
| --- | --- |
| Repository | `kpc002/protocols-website` |
| Production branch | `cf-pages` |
| Framework preset | None |
| Build command | `exit 0` |
| Build output directory | `.` |
| Root directory | Leave blank |

These dashboard settings were discussed but were not inspected directly during this session. Deploying the source branch `main` with these static-file settings would skip the Quarto build and authentication packaging.

## Store the shared password in Cloudflare

1. Open **Workers & Pages** in the correct Cloudflare account and select the Pages project serving `protocols-website.pages.dev`.
2. Open **Settings > Variables and Secrets > Add**.
3. Choose **Secret**, name it `SITE_PASSWORD`, and enter the shared password as its value.
4. Save it for **Production**. Configure the secret for **Preview** as well if preview deployments will use this Function.
5. Create a new deployment after saving so the deployment uses the secret.

The JavaScript references only `env.SITE_PASSWORD`; it must not contain the password itself.

### Error encountered: Project not found

Saving the secret in the dashboard returned:

> Project not found. The specified project name does not match any of your existing projects.

The underlying cause and a successful save have not been confirmed. Reopen the Pages project from **Workers & Pages**, verify the Cloudflare account and actual project name, refresh, and retry. Changing the secret type to Text is not a solution.

If the dashboard still fails, the documented CLI alternative is:

```bash
npx wrangler login
npx wrangler pages project list
npx wrangler pages secret put SITE_PASSWORD --project-name EXACT_PROJECT_NAME
```

Replace `EXACT_PROJECT_NAME` with the name returned by the project list, then enter the password at the prompt. Do not include the password in the command. If the project is absent, check the selected Cloudflare account before creating another project. These commands were provided as troubleshooting instructions; they were not run in this session.

## Cloudflare checks still required

- Set **Settings > Runtime > Fail open / closed** to **Fail closed**, so exhausting the Functions allowance does not expose static files without authentication.
- Verify that the production deployment includes `_worker.js` and uses `SITE_PASSWORD`.
- Test in a private browser window: missing or incorrect credentials must block pages, images, and direct downloads; the username `Goldrath Lab` and the shared password must allow them.
- If preview deployments are enabled, verify their authentication too. Older deployments created before adding the Function may still need Cloudflare Access protection or removal.
- If Cloudflare Access was enabled earlier, remove overlapping Access protection only after verifying Basic Authentication. Keep preview protection where still needed.
- Cloudflare protection applies to the Cloudflare deployment. Review any separate GitHub Pages site and public repository access before considering the documentation private.

## Local rendering and validation

A complete render was started from the project root with:

```bash
XDG_CACHE_HOME=/tmp/protocols-quarto-cache quarto render .
```

The temporary cache avoids the previously recorded Quarto Sass cache issue. Render output is captured in `/tmp/protocols-quarto-render.log`; that log is local and temporary, not a repository artifact.

The complete render succeeded with exit code 0 and reported `Output created: _site/index.html`. It processed 463 input files using the locally available Quarto 1.3.450. This README was created after the render selected its inputs, so it will be included on a future full render.

The render reported five non-fatal unresolved cross-reference warnings in the existing DESeq2 tutorial for `@tbl-counts`, `@fig-pca`, `@fig-distance`, `@fig-ma_plot`, and `@fig-ma_plot_lfc`. No render errors were reported. `git diff --check` also passed.

Local rendering does not verify the Cloudflare runtime or secret storage. The deployment and authentication checks above remain outstanding.

## References

- [Cloudflare Pages advanced mode and _worker.js](https://developers.cloudflare.com/pages/functions/advanced-mode/)
- [Cloudflare HTTP Basic Authentication example](https://developers.cloudflare.com/workers/examples/basic-auth/)
- [Cloudflare Pages secret storage](https://developers.cloudflare.com/pages/functions/bindings/#secrets)
- [Wrangler Pages commands](https://developers.cloudflare.com/workers/wrangler/commands/pages/)
- [Pages Functions routing and request-limit behavior](https://developers.cloudflare.com/pages/functions/routing/)
