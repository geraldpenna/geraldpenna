# CLAUDE.md

This file provides guidance to AI assistants (Claude and others) working with this repository.

## About the Owner

**Gerald C. Penna** — Senior Database Administrator with 25+ years of experience.

Key background for AI assistants to understand:

- **Primary expertise:** Oracle (RAC, Exadata, Data Guard, Golden Gate, RMAN) and PostgreSQL
- **Cloud platforms:** AWS (RDS, Aurora, EC2, IAM, S3, CloudWatch, Secrets Manager) and Azure (Flex Server, Key Vault, DBeaver, SolarWinds, Dynatrace)
- **Additional databases:** SQL Server, DB2, MySQL, Neo4j, Cassandra, TimesTen
- **Scripting:** Unix/Korn Shell, SQL, PowerShell, Jenkins
- **Scale:** Has supported 120M+ AT&T Wireless customers; currently manages 70+ databases including a 60TB Oracle 2-node RAC cluster with 2 standby databases
- **Notable:** First full-time Oracle Exadata DBA at AT&T; 5 years Exadata, 10 years RAC experience; Homeland Security clearance (SSA)
- **Current role:** Postgres & Oracle DBA on Azure Cloud at Cigna

### What this means for AI assistants
- Assume Gerald has deep, expert-level knowledge of database internals. Do not over-explain basic DBA concepts.
- Scripts, queries, and tooling should reflect production-grade, enterprise standards.
- Prefer Unix/shell scripting idioms he is already familiar with.
- When discussing cloud resources, he is experienced with both AWS and Azure — clarify the target environment when relevant.
- Security and availability are top priorities; never suggest shortcuts that trade off either.

---

## Repository Overview

**Owner:** geraldpenna
**Repository:** geraldpenna/geraldpenna
**Status:** Personal/portfolio repository — content will be added over time.

This repository likely contains scripts, tooling, documentation, or project work related to Gerald's DBA career. As content is added, update this file to reflect the actual structure.

---

## Development Branch

When contributing to this repository, always develop on the designated feature branch:

- Current active branch: `claude/add-claude-documentation-KnQIL`
- Never push directly to `main` or `master` without explicit permission.
- Use descriptive commit messages that explain *why* a change was made, not just *what* changed.

---

## Git Workflow

### Branching
- Feature branches follow the pattern: `claude/<description>-<session-id>`
- Always verify you are on the correct branch before committing.

### Committing
```bash
git add <specific-files>          # Stage specific files — never blindly git add -A
git commit -m "Short summary

Longer description if needed."
```

### Pushing
```bash
git push -u origin <branch-name>
```

If a push fails due to network errors, retry up to 4 times with exponential backoff (2s, 4s, 8s, 16s).

---

## Database Conventions

Given Gerald's background, scripts and SQL in this repo should follow these conventions:

### SQL / PL-SQL / PL/pgSQL
- Use uppercase for SQL keywords (`SELECT`, `FROM`, `WHERE`, etc.)
- Qualify table and column names clearly; avoid ambiguous aliases
- Include inline comments for non-obvious logic
- For Oracle: follow AWR/ASH-friendly query patterns; avoid hints unless benchmarked
- For Postgres: prefer `EXPLAIN (ANALYZE, BUFFERS)` output when documenting tuning work

### Shell Scripts
- Use `#!/bin/bash` or `#!/bin/ksh` shebang as appropriate
- Include usage/help output (`-h` flag)
- Log actions with timestamps
- Always validate required parameters before executing destructive operations
- Use environment variables or secure vaults for credentials — never hardcode passwords

### AWS / Azure
- Store credentials in Secrets Manager (AWS) or Key Vault (Azure) — never in scripts or config files
- Tag resources appropriately (environment, owner, project)
- Prefer parameterized, reusable scripts over one-off commands

---

## AI Assistant Guidelines

### General Principles

1. **Read before writing** — Always read existing files before editing them. Never modify code you haven't reviewed.
2. **Minimal changes** — Only make changes that are directly requested or clearly necessary. Avoid over-engineering.
3. **No unnecessary files** — Do not create files unless absolutely required. Prefer editing existing files.
4. **No speculative features** — Do not add error handling, fallbacks, or abstractions for hypothetical scenarios.
5. **Security first** — Never introduce SQL injection, XSS, command injection, or other OWASP Top 10 vulnerabilities. Credentials must never appear in plaintext.

### Code Style
- Follow the conventions already present in the codebase.
- Do not add docstrings, comments, or type annotations to code you did not change.
- Only add comments where logic is not self-evident.
- Avoid backwards-compatibility hacks (e.g., renaming unused vars, re-exporting removed types).

### Risky Actions — Always Confirm First
Before performing any of the following, check with the user:
- Deleting files, branches, or **database objects (tables, schemas, users)**
- Force-pushing (`git push --force`)
- Hard resets (`git reset --hard`)
- Modifying CI/CD pipelines
- Pushing to shared/production branches
- Running DDL (`DROP`, `TRUNCATE`, `ALTER`) against any database
- Modifying RMAN, Data Guard, or replication configurations

### Tool Usage
- Use dedicated tools (Read, Edit, Write, Grep, Glob) instead of shell equivalents (`cat`, `grep`, `find`).
- Parallelize independent tool calls for efficiency.
- Use the TodoWrite tool to track multi-step tasks.

---

## Project Structure

> **Note:** This section will be populated once source code is added to the repository.

Likely content to expect:
- Oracle and Postgres administration scripts
- AWS/Azure automation (CLI scripts, CloudFormation, Terraform, or ARM templates)
- Performance tuning queries and notes
- Migration utilities (Oracle-to-Postgres conversions, version upgrades)
- Monitoring and alerting scripts

---

## Development Workflow

> **Note:** This section will be updated once the tech stack is established.

---

## Environment Setup

> **Note:** Document required environment variables, secrets, and local setup steps here once the project has defined content.

Key environment variables likely needed (never hardcode values):
- `DB_HOST`, `DB_PORT`, `DB_NAME`
- `DB_USER`, `DB_PASS` (or vault reference)
- `AWS_PROFILE` / `AZURE_SUBSCRIPTION_ID`
- `ORACLE_HOME`, `ORACLE_SID`, `LD_LIBRARY_PATH` (for Oracle scripts)
- `PGPASSFILE` or `PGPASSWORD` (for Postgres scripts, prefer `.pgpass` file)

---

## Updating This File

This file should be kept current. When making significant changes to the project (new tech stack, new conventions, restructuring, new database environments), update the relevant sections of this file as part of the same commit.
