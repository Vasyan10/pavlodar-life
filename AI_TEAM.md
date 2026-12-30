# Pavlodar Life — AI Director team

This repository provides **project-scoped instructions** for Codex, not an always-on server or permanently running team. ChatGPT web may use supported hosted subagents when the active conversation supports delegation. Codex clients recognize agent definitions from `.codex/agents/` when the repository is loaded in a trusted environment. These are separate execution surfaces; the TOML files do not themselves launch workers.

## Roles
| Role | Focus | Default mode |
| --- | --- | --- |
| AI Director (main agent, `AGENTS.md`) | Scope, task assignment, synthesis, PR review | Coordinator |
| `world_engineer` | Geography, roads, 3D environment, NPC navigation | Read then scoped write |
| `gameplay_developer` | Movement, vehicles, jobs, multiplayer | Read then scoped write |
| `economy_architect` | Money, property, server transactions | Read then scoped write |
| `ui_designer` | 3D presentation and game UI | Read then scoped write |
| `game_analyst` | Independent design and technical critique | Read-only by default |
| `qa_engineer` | Tests, bug reproduction, regression | Read-only by default |

## Example first request
> AI Director: inspect the latest `main` and open PRs. Delegate a read-only audit of map/road geometry to `world_engineer`, gameplay/vehicle architecture to `gameplay_developer`, and existing regression coverage to `qa_engineer`. Wait for findings; ask `game_analyst` to rank critical risks. Return a referenced P0-P3 backlog. Do not change files or merge PRs without explicit instruction.

## Safe development cycle
1. Read latest `main`, open issues and PRs. Avoid overlapping work from the Grok team.
2. Write acceptance criteria and define touched files before implementation.
3. Spawn independent agents for bounded work. Do not simultaneously write the same source files.
4. Implement on a **feature branch**, create a PR and list tests.
5. Independently review and validate; merge or publish **only after the owner's approval**.

## Technical baseline
- Run locally in a separate sandbox checkout via `python -m http.server --directory dist 8000`, when shell access is available.
- Tests: see `README.md` and `AGENTS.md`. Follow actual repository workflows on the current branch.
- The owner forbids modification of local Windows files: `C:\Users\пк\Downloads\bogotown-main\bogotown-main`.
- Public site: https://vasyan10.github.io/pavlodar-life/
- No external accounts, secrets, payments, production deploy, or main-branch commits without explicit permission.
