# CLAUDE.md

This file provides guidance to AI assistants (Claude and others) working with this repository.

## Repository Overview

**Owner:** geraldpenna
**Repository:** geraldpenna/geraldpenna
**Status:** Newly initialized — no source code has been committed yet.

This is a fresh git repository. As the project evolves, this file should be updated to reflect the actual codebase structure, conventions, and workflows.

---

## Development Branch

When contributing to this repository, always develop on the designated feature branch:

- Current active branch: `claude/add-claude-documentation-KnQIL`
- Never push directly to `main` or `master` without explicit permission.
- Use descriptive commit messages that explain *why* a change was made, not just *what* changed.

---

## Git Workflow

### Branching
- Feature branches should follow the pattern: `claude/<description>-<session-id>`
- Always verify you are on the correct branch before committing.

### Committing
```bash
git add <specific-files>          # Stage specific files, not git add -A blindly
git commit -m "Short summary

Longer description if needed."
```

### Pushing
```bash
git push -u origin <branch-name>
```

If a push fails due to network errors, retry up to 4 times with exponential backoff (2s, 4s, 8s, 16s).

---

## AI Assistant Guidelines

### General Principles

1. **Read before writing** — Always read existing files before editing them. Never modify code you haven't reviewed.
2. **Minimal changes** — Only make changes that are directly requested or clearly necessary. Avoid over-engineering.
3. **No unnecessary files** — Do not create files unless absolutely required. Prefer editing existing files.
4. **No speculative features** — Do not add error handling, fallbacks, or abstractions for hypothetical scenarios.
5. **Security first** — Never introduce SQL injection, XSS, command injection, or other OWASP Top 10 vulnerabilities.

### Code Style
- Follow the conventions already present in the codebase.
- Do not add docstrings, comments, or type annotations to code you did not change.
- Only add comments where logic is not self-evident.
- Avoid backwards-compatibility hacks (e.g., renaming unused vars, re-exporting removed types).

### Risky Actions — Always Confirm First
Before performing any of the following, check with the user:
- Deleting files, branches, or database tables
- Force-pushing (`git push --force`)
- Hard resets (`git reset --hard`)
- Modifying CI/CD pipelines
- Pushing to shared/production branches
- Sending messages or creating PRs/issues on behalf of the user

### Tool Usage
- Use dedicated tools (Read, Edit, Write, Grep, Glob) instead of shell equivalents (`cat`, `grep`, `find`).
- Parallelize independent tool calls for efficiency.
- Use the TodoWrite tool to track multi-step tasks.

---

## Project Structure

> **Note:** This section will be populated once source code is added to the repository.

When the project is initialized, document:
- Top-level directory layout
- Main entry points
- Key modules and their responsibilities
- Test locations and how to run them
- Build and lint commands

---

## Development Workflow

> **Note:** This section will be updated once the tech stack is established.

Typical workflow once project is set up:

```bash
# Install dependencies
# (command depends on tech stack: npm install / pip install / cargo build / etc.)

# Run tests
# (command depends on tech stack: npm test / pytest / cargo test / etc.)

# Run linter
# (command depends on tech stack: npm run lint / flake8 / clippy / etc.)

# Build
# (command depends on tech stack: npm run build / cargo build --release / etc.)
```

---

## Environment Setup

> **Note:** Document required environment variables, secrets, and local setup steps here once the project has a defined tech stack.

---

## Updating This File

This file should be kept current. When making significant changes to the project (new tech stack, new conventions, restructuring), update the relevant sections of this file as part of the same commit.
