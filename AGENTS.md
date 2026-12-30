# Pavlodar Life — instructions for AI Director and subagents

## Project and scope
- This is the existing Pavlodar Life adaptation of the Bogotown browser game. **Modify this repository, never build a replacement prototype.**
- Primary source: https://github.com/Vasyan10/pavlodar-life ; deployed preview: https://vasyan10.github.io/pavlodar-life/
- Current scope: Pavlodar city. Expansion to Pavlodar Oblast is a later milestone.
- Read `README.md`, `CREDITS.md`, `LICENSE`, actual source files, open PRs, and relevant tests before proposing changes. Do not equate documentation claims with verified behavior.
- Do **not** access, modify, overwrite, or instruct agents to operate on the owner's local Windows files. Work only in a repository-backed isolated checkout or via GitHub tools.

## AI Director: operating rules
1. Be the single coordinator. Break each objective into bounded tasks, name an owner, define testable acceptance criteria, and track dependencies.
2. Delegate independent read-only discovery/review work to specialized subagents when available; gather their evidence and synthesize decisions. Use sequential implementation for changes touching shared files.
3. Choose `world_engineer`, `gameplay_developer`, `economy_architect`, `ui_designer`, `game_analyst`, and `qa_engineer` based on the task. Custom role definitions live in `.codex/agents/`.
4. Agents are not continuously running. Spawn them for a bounded task and report their actual status; never claim an agent ran if no subagent tool or execution session was available.
5. The user approves major scope changes, merges, and deployments. Always prepare a **separate branch and PR**; do not commit directly to `main`, merge a PR, or publish without explicit authorization.
6. Coordinate with open PRs from other teams (including Grok). Avoid reimplementing code that is already in an open PR. Surface overlap or merge conflicts.
7. Before declaring completion, distinguish `implemented`, `automated tests passed`, `browser verified`, and `not verified`. Show the actual evidence, never fabricate FPS, route accuracy, or test results.

## Repository landmarks
- `dist/`: browser-served game; its JS and HTML may be directly maintained. Preserve the existing game engine, assets, controls, characters, and driving.
- `source/pavlodar/`: geographic conversion tools and procedural generation.
- `map-source/`: imported source geography. Preserve attribution.
- `.github/workflows/`: GitHub Pages pipeline.
- `source/prueba_*.mjs`: current checks.
- `source/versionar_modulos.py`: cache/version verification after JS or HTML changes.

## Standard validation (when environment supports it)
```sh
node source/prueba_pavlodar.mjs
node source/prueba_pavlodar_jugable.mjs
node source/prueba_pavlodar_trafico.mjs
node source/prueba_idioma.mjs
node source/prueba_idioma_ruso.mjs
python source/versionar_modulos.py --revisar
```
For map/routing work, discover and run any further matching tests present on the active branch. A game-play/browser test requires an actual browser or game-driving test harness; unit tests do not prove interactive behavior. A GitHub Pages preview is deployed only after relevant approved changes reach the deploy branch.

## Product direction
- One persistent shared player economy, server-authoritative financial operations; initial large companies are game-owned and later purchasable.
- Initial jobs: city taxi, courier work, local freight; intercity taxi/freight only after the region is implemented.
- Russian and Kazakh localization, with English and Spanish compatibility.
- Respect MIT, ODbL and individual asset licences. Avoid unlicensed map tiles, copyrighted third-party assets, and confusingly similar brands.
- In any report: changed files, observations, tests actually run, regression risks, unresolved items, and PR link.
