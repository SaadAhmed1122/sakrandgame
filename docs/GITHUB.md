# GitHub and publishing, for the owner

```mermaid
flowchart LR
  I[Issue] --> P[Pull request] --> C{Checks} -->|red| P
  C -->|green| R[Agent reads it<br>owner decides] -->|merge| M[main] --> C2{Checks again} --> D[Cloudflare] --> V[Is it live?]
```

| File | Does |
|---|---|
| `.github/workflows/check.yml` | Project rules, types, all unit tests with the mission bot, build, start of the game in a browser |
| `.github/workflows/publish.yml` | After every change of `main`: the same checks, upload to Cloudflare, test that the new version is live |
| `.github/dependabot.yml` | Proposes small tool updates once a month |
| `.claude/agents/sakrand-github.md` | Agent for issues, contributions, publishing and documents |

The checks do not judge beauty, language or real phones.

## Everyday use

Start `claude` in the project and say:

- *"Use sakrand-github: check the new contributions."* It reads and reports.
- *"Use sakrand-github: check the new contributions and publish the good ones."* It approves and merges what is harmless, tested and green, and asks you about the rest.
- *"Use sakrand-github: plan the next milestone about …"*

## Set up once

1. **Cloudflare key.** In the Cloudflare dashboard: My Profile, API Tokens, Create Token, template "Edit Cloudflare Workers", limited to your account and your domain.
2. **Store the settings**, in the project folder. The first two commands ask for the value, so that it is not written anywhere:

```bash
gh secret set CLOUDFLARE_API_TOKEN --env production
gh secret set CLOUDFLARE_ACCOUNT_ID --env production
gh secret set WRANGLER_CONFIG --env production < wrangler.jsonc
gh variable set SITE_URL --env production      # the address of the game
```

3. The environment `production` accepts only the branch `main`, and `main` accepts only pull requests with a green "Ready" and one approval.

Until the settings exist, "Publish" shows the warning "Not published" and changes nothing.

## Going back

Open the merged pull request, press **Revert** and merge the new pull request: the old version is published again. Faster in an emergency: `npx wrangler rollback`.

After this setup do not upload from your own computer any more: the next change of `main` would replace it.
