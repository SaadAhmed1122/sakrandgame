# Contributing

Thank you for helping. You do not need to be a programmer: people who know Sakrand, or who speak Sindhi or Urdu, are just as useful.

**New here? Read [First steps](docs/FIRST_STEPS.md)**: three ways to help, two of them without installing anything. Tasks are in the [issues](https://github.com/SaadAhmed1122/sakrandgame/issues).

## Good first things to do

- **Sindhi and Urdu.** No native speaker has checked the texts. Sindhi story lines are in `scripts/voice/story.sd.txt`, their pronunciation in `scripts/voice/sindhi_words.txt`, the interface in `src/data/ui_strings.json`.
- **The town.** Tell us about a shop, street or landmark that is missing or in the wrong place.
- **Your phone.** Say which phone and browser you used, whether it ran smoothly, and what looked wrong.
- **Code and models.** See the known issues in the [README](README.md).

## Set up

Node.js 22 or newer, then:

```bash
npm install
npm run dev
```

The packed models, textures and voices are in the repository, so Blender and Python are only needed to change them.

## Working with an AI assistant

The agents, skills and rules that built the game are in the repository. Run `bash scripts/setup_ai.sh`, start `claude` and describe your change. Details, also for other tools: [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md). You are responsible for what you submit, so check it yourself.

## Before you open a pull request

```bash
npm run build      # must finish without type errors
npx vitest run     # must pass; it includes a bot that plays every mission
```

If you changed drawing or models, also run `node tests/perf/profile.mjs medium --phone` (needs Google Chrome) and stay inside the budgets in [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md).

The same checks run by themselves on every pull request.

- One subject per pull request, with a screenshot if it can be seen.
- Every text a player sees needs English, Urdu and Sindhi. Write it for players: no codes, file names or raw errors.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module borders and [docs/EXTENDING.md](docs/EXTENDING.md) for recipes.

## What we cannot accept

- Anything from GTA, Rockstar or another game.
- Photos, music, voices or models without a licence that allows sharing. Add the author and licence to [CREDITS.md](CREDITS.md).
- Copied map tiles, business logos, phone numbers, or the faces and names of private people.

By contributing you agree that your work is published under the [MIT licence](LICENSE).
