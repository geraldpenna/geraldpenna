# pg-insights — Complete Installation & Features Reference

**Tool:** pg-insights  
**Version:** v0.1  
**Type:** Open-source, self-hosted PostgreSQL monitoring dashboard  
**Architecture:** Next.js (single-server, stateless)  
**Author:** Community open-source project  
**Document prepared by:** Gerald C. Penna, Senior DBA  
**Date:** 2026-05-18

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Installation — Linux / macOS](#installation--linux--macos)
4. [Installation — Windows](#installation--windows)
5. [PostgreSQL Configuration Required](#postgresql-configuration-required)
6. [Environment Variables](#environment-variables)
7. [Running the Application](#running-the-application)
8. [Complete Feature Reference](#complete-feature-reference)
9. [Known Limitations](#known-limitations)
10. [Troubleshooting](#troubleshooting)
11. [Feature Gap Summary vs Enterprise Tools](#feature-gap-summary-vs-enterprise-tools)

---

## Overview

pg-insights is a lightweight, open-source PostgreSQL monitoring dashboard built with Next.js. It connects to a single PostgreSQL database instance and provides real-time visibility into queries, sessions, tables, indexes, and vacuum activity through a browser-based UI.

**Design philosophy:** Simplicity and zero-friction setup. Point it at one database, get instant visibility — no infrastructure, no accounts, no configuration files.

**Intended audience:** Individual developers and small teams who need a quick dashboard without standing up a full monitoring stack.

**Key constraint:** Stateless and single-database. Each page refresh re-queries PostgreSQL. No authentication. No history. No alerting.

---

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | ≥ 16.x (18.x recommended) | LTS release preferred |
| npm | ≥ 8.x | Bundled with Node.js |
| PostgreSQL | ≥ 12 | pg_stat_statements must be installed |
| pg_stat_statements | any | Required for query performance page |
| Network access | — | App server must reach the Postgres host/port |

**Check Node.js version:**
```bash
node --version
npm --version
```

If Node.js is not installed, download from: https://nodejs.org/en/download (use the LTS installer).

---

## Installation — Linux / macOS

```bash
# 1. Clone the repository
git clone https://github.com/<owner>/pg-insights.git
cd pg-insights

# 2. Install dependencies
npm install

# 3. Set the database connection string
export DATABASE_URL="postgres://username:password@hostname:5432/database_name"

# 4. Start the development server
npm run dev
```

The application will be available at: `http://localhost:3000`

**For a production build:**
```bash
npm run build
npm start
```

---

## Installation — Windows

### Step 1 — Install Node.js
1. Go to https://nodejs.org/en/download
2. Download the **Windows Installer (.msi)** — LTS version
3. Run the installer, accept defaults, check "Add to PATH"
4. **Close and reopen** any terminal windows after installation
5. Verify: open PowerShell and run `node --version`

### Step 2 — Clone and install

Open PowerShell or Command Prompt:

```powershell
# Clone the repository
git clone https://github.com/<owner>/pg-insights.git
cd pg-insights

# Install dependencies
npm install
```

### Step 3 — Set the connection string

**PowerShell:**
```powershell
$env:DATABASE_URL = "postgres://username:password@hostname:5432/database_name"
npm run dev
```

**Command Prompt (cmd.exe):**
```cmd
set DATABASE_URL=postgres://username:password@hostname:5432/database_name
npm run dev
```

### Step 4 — Open the dashboard

Navigate to: `http://localhost:3000`

> **Note:** You must use `npm run dev` in development. Running `npm start` without a prior `npm run build` will fail — Next.js requires a build step before `npm start` works.

---

## PostgreSQL Configuration Required

### 1. Enable pg_stat_statements

pg_stat_statements must be loaded at server startup. This requires a configuration change and **server restart** (not just reload).

**Edit postgresql.conf:**
```
shared_preload_libraries = 'pg_stat_statements'
pg_stat_statements.track = all
pg_stat_statements.max = 10000
```

**Create the extension (run once per database):**
```sql
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
```

**Verify it is working:**
```sql
SELECT count(*) FROM pg_stat_statements;
```

> If `shared_preload_libraries` was not already set, the PostgreSQL service must be **fully restarted** — `pg_reload_conf()` is insufficient for this parameter.

### 2. Create a monitoring role (recommended)

Do not connect pg-insights as a superuser in production. Create a dedicated read-only monitoring account:

```sql
-- Create the role
CREATE ROLE pginsights WITH LOGIN PASSWORD 'your_secure_password';

-- Grant monitor access (PostgreSQL 10+)
GRANT pg_monitor TO pginsights;

-- Grant access to pg_stat_statements
GRANT SELECT ON pg_stat_statements TO pginsights;
```

`pg_monitor` grants read access to all `pg_stat_*` views, `pg_stat_activity`, and related system views without superuser.

### 3. pg_hba.conf — Allow the monitoring user to connect

If pg-insights is running on a different host than PostgreSQL, add an entry to `pg_hba.conf`:

```
# TYPE  DATABASE        USER            ADDRESS             METHOD
host    your_database   pginsights      <app_server_ip>/32  scram-sha-256
```

**If the server uses LDAP/Active Directory authentication** for other users, add the monitoring role entry above any LDAP catch-all line so it is matched first.

After editing pg_hba.conf, reload configuration (no restart required):
```sql
SELECT pg_reload_conf();
```

---

## Environment Variables

pg-insights uses a single required environment variable:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | **Yes** | Full PostgreSQL connection string |
| `PORT` | No | Port to listen on (default: 3000) |

### Connection String Format

```
postgres://username:password@hostname:port/database_name
```

**Examples:**

```bash
# Local PostgreSQL
DATABASE_URL="postgres://pginsights:password@localhost:5432/mydb"

# Remote server
DATABASE_URL="postgres://pginsights:password@db.internal.company.com:5432/production"

# With SSL
DATABASE_URL="postgres://pginsights:password@hostname:5432/mydb?sslmode=require"

# AWS RDS
DATABASE_URL="postgres://pginsights:password@mydb.abc123.us-east-1.rds.amazonaws.com:5432/mydb"
```

> **Security note:** Never commit the `DATABASE_URL` to source control. Use environment variables, a `.env.local` file (git-ignored), or a secrets manager.

---

## Running the Application

### Development mode (hot reload)
```bash
npm run dev
```
Starts on `http://localhost:3000`. Source changes reload automatically.

### Production mode
```bash
npm run build   # Compile the Next.js app (run once)
npm start       # Start the production server
```

### Keep it running (Linux — systemd example)

```ini
[Unit]
Description=pg-insights PostgreSQL Dashboard
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/pg-insights
Environment=DATABASE_URL=postgres://pginsights:pass@localhost:5432/mydb
Environment=PORT=3000
ExecStart=/usr/bin/npm start
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable pg-insights
sudo systemctl start pg-insights
```

### Keep it running (Windows — simple approach)

Use **Task Scheduler** or **NSSM** (Non-Sucking Service Manager) to run `npm start` as a background service.

---

## Complete Feature Reference

### Overview Page

| Feature | Detail |
|---|---|
| Database size | Total size via `pg_database_size()` |
| Active connections | Count from `pg_stat_activity` where state != 'idle' |
| Cache hit ratio | `(blks_hit / (blks_hit + blks_read)) * 100` from `pg_stat_database` |
| Transaction counts | Commits and rollbacks from `pg_stat_database` |
| Server settings | Selected GUC parameters from `pg_settings` (version, max_connections, shared_buffers, work_mem, etc.) |

> **Point-in-time only.** Values reset when the page is refreshed. No historical trend data is stored.

---

### Queries Page

Powered by `pg_stat_statements`. Shows all queries executed against the monitored database.

| Column | Source | Description |
|---|---|---|
| Query | `pg_stat_statements.query` | Normalized query text (parameters replaced with `$1`, `$2`) |
| Calls | `calls` | Total number of executions |
| Avg time (ms) | `mean_exec_time` | Mean execution time in milliseconds |
| Total time (ms) | `total_exec_time` | Cumulative execution time |
| Rows | `rows` | Total rows returned across all calls |
| Shared blk hits | `shared_blks_hit` | Buffer cache hits |
| Shared blk reads | `shared_blks_read` | Disk reads (cache misses) |

**Sorting:** Partial — some columns sortable via UI. Cannot sort by multiple columns simultaneously or see % of total time.

**Requirement:** `pg_stat_statements` extension must be installed and loaded at server startup.

---

### Active Sessions Page

Queries `pg_stat_activity` in real time.

| Column | Description |
|---|---|
| PID | Backend process ID |
| User | Database role name |
| Application | `application_name` — client application identifier |
| State | idle / active / idle in transaction / etc. |
| Wait event | Current wait event type and name |
| Query | Currently executing or last executed query |
| Duration | How long the current state has been active |

> Does not highlight or flag idle-in-transaction sessions. Does not show lock blocking chains.

---

### Tables Page

Queries `pg_stat_user_tables` and `pg_class`.

| Column | Description |
|---|---|
| Schema | Table schema name |
| Table | Table name |
| Live rows | Estimated live tuple count |
| Dead rows | Dead tuples not yet vacuumed |
| Sequential scans | Total seq scans since last stats reset |
| Index scans | Total index scans |
| Last vacuum | Timestamp of last manual vacuum |
| Last autovacuum | Timestamp of last autovacuum |
| Size | Total table size (table + TOAST + indexes) |

> Does not flag tables needing maintenance. No cache hit ratio per table. No bloat estimation.

---

### Indexes Page

Queries `pg_stat_user_indexes` and `pg_indexes`.

| Column | Description |
|---|---|
| Schema / Table | Index location |
| Index name | Index identifier |
| Index scans | Total index scans since last stats reset |
| Tuples read | Rows returned by index scans |
| Tuples fetched | Heap rows actually fetched |
| Index size | Size on disk |
| Index definition | `pg_get_indexdef()` — full CREATE INDEX statement |

**Unused index detection:** Partial. Indexes with zero scans are surfaced but not prominently flagged with size-waste analysis.

> Does not detect duplicate/redundant indexes. No bloat estimation. No missing index recommendations.

---

### Vacuum Page

Queries `pg_stat_user_tables` for vacuum history.

| Column | Description |
|---|---|
| Table | Schema-qualified table name |
| Last vacuum | Most recent manual `VACUUM` timestamp |
| Last autovacuum | Most recent autovacuum timestamp |
| Last analyze | Most recent `ANALYZE` timestamp |
| Last autoanalyze | Most recent autoanalyze timestamp |
| Dead tuples | `n_dead_tup` — tuples eligible for vacuum |
| Vacuum count | Total number of vacuums |

> Does not show live vacuum progress (`pg_stat_progress_vacuum`). Does not calculate autovacuum threshold proximity. No XID wraparound risk analysis.

---

### Settings Page

Displays selected PostgreSQL server configuration parameters from `pg_settings`.

Typically includes:
- `server_version`
- `max_connections`
- `shared_buffers`
- `effective_cache_size`
- `work_mem`
- `maintenance_work_mem`
- `wal_level`
- `log_min_duration_statement`

> Read-only display. No ability to change settings from the UI.

---

## Known Limitations

### Security
- **No authentication.** Anyone who can reach port 3000 sees the full dashboard. Not safe to expose on a shared or public network.
- **No role-based access.** There is no concept of admin vs viewer. All access is identical.
- **No HTTPS termination.** Must be placed behind a reverse proxy (nginx, Caddy) for TLS.

### Multi-Database
- **Single database only.** One `DATABASE_URL` environment variable — one database per deployment.
- To monitor multiple Postgres instances, you must deploy multiple copies of pg-insights on different ports.
- No UI database switcher. No per-database health indicators.

### Historical Data
- **Stateless and point-in-time.** No metrics are persisted between page loads.
- Cannot answer questions like "Was cache hit degraded at 2 AM?" or "When did connection count spike?"
- No time-series charts. No trend analysis. No configurable retention windows.

### Alerting
- **No alerting system.** Finding problems requires manually watching the dashboard.
- No threshold rules, no email notifications, no Slack/webhook integration.
- No on-call routing or PagerDuty-style escalation.

### Query Analysis
- **No EXPLAIN visualizer.** Slow query investigation requires copying the query out of the dashboard and running EXPLAIN manually in psql or another tool.
- No cost heatmap. No actual vs estimated row comparison. No plan node drill-down.

### Index Analysis
- **No missing index recommendations.** High-seq-scan tables are not flagged as candidates.
- **No duplicate index detection.** Redundant indexes waste disk and slow writes silently.
- **No index bloat estimation.** B-tree bloat is not calculated.
- **No hypopg support.** Cannot test a hypothetical index before creating it.

### Other Gaps
- No lock blocking chain visualization
- No replication lag monitoring (write/flush/replay lag per standby)
- No idle-in-transaction detection (transactions left open by application bugs)
- No XID wraparound risk tracking (can cause database-wide outage if uncaught)
- No temp file / work_mem spill tracking
- No Docker Compose packaging
- No persistent configuration store (all settings are environment variables)

---

## Troubleshooting

### `npm: command not found`
Node.js is not installed or not in PATH. Download from https://nodejs.org and restart your terminal after installation.

### `npm start` fails with "build not found"
You are running `npm start` without first building. Run `npm run build` then `npm start`. Use `npm run dev` in development.

### "role X is not permitted to log in"
The PostgreSQL role was created without the LOGIN privilege:
```sql
ALTER ROLE pginsights WITH LOGIN PASSWORD 'your_password';
```

### LDAP authentication failed for pginsights role
The server uses LDAP/AD for authentication but pg_hba.conf matches the pginsights user against the LDAP block. Add a specific `scram-sha-256` line **above** the LDAP catch-all in pg_hba.conf:
```
host    mydb    pginsights    <app_ip>/32    scram-sha-256
```
Then reload: `SELECT pg_reload_conf();`

### Queries page shows no data / error
pg_stat_statements is not installed or not loaded. Verify:
```sql
-- Check if extension is installed in this database
SELECT * FROM pg_extension WHERE extname = 'pg_stat_statements';

-- Check if it is loaded at the server level
SHOW shared_preload_libraries;
```
If `shared_preload_libraries` does not include `pg_stat_statements`, add it to postgresql.conf and **restart** the PostgreSQL service. A reload is not sufficient.

### Dashboard is inaccessible from other machines
By default Next.js dev server only listens on `127.0.0.1`. For network access in dev:
```bash
npm run dev -- -H 0.0.0.0
```
Or place nginx in front of it and proxy to localhost:3000.

### High CPU / memory on the app server
pg-insights is stateless and re-queries PostgreSQL on every page load. Under high refresh rates or many concurrent users, this generates many simultaneous PostgreSQL queries. Consider adding a reverse proxy with request rate limiting.

---

## Feature Gap Summary vs Enterprise Tools

The table below scores pg-insights across key capability areas compared to enterprise-grade PostgreSQL monitoring solutions.

| Capability Area | pg-insights | Enterprise Grade |
|---|---|---|
| Authentication & access control | ✗ None | JWT/SSO, RBAC, MFA |
| Multi-database management | ✗ 1 DB only | Unlimited instances, UI switcher |
| Historical metric retention | ✗ None | 30–90 days, configurable |
| Alerting (email / webhook) | ✗ None | Threshold rules, PagerDuty, Slack |
| EXPLAIN plan visualizer | ✗ None | Visual tree, cost heatmap, row estimate accuracy |
| Lock blocking chain | ✗ None | Blocked PID → blocking PID chain |
| Replication monitoring | ✗ None | Write/flush/replay lag per standby |
| XID wraparound risk | ✗ None | Age % vs freeze_max_age with bar chart |
| Index advisor | ✗ None | Seq scan candidates + hypopg hypothetical testing |
| Idle-in-transaction detection | ✗ None | Sessions with open transactions flagged |
| Autovacuum threshold ranking | ✗ None | Tables ranked by % toward vacuum trigger |
| Duplicate index detection | Partial | Full indkey comparison, size waste |
| Docker deployment | ✗ None | One-command `docker compose up` |
| Data privacy (self-hosted) | ✓ | ✓ (no telemetry, no SaaS) |

**Score: pg-insights achieves approximately 16 of 55 enterprise monitoring capabilities.**

---

## Quick Reference Card

```
START:        npm run dev
PRODUCTION:   npm run build && npm start
PORT:         http://localhost:3000
CONNECTION:   DATABASE_URL=postgres://user:pass@host:5432/db
EXTENSIONS:   pg_stat_statements (required)
PERMISSIONS:  GRANT pg_monitor TO <role>;
RELOAD CONF:  SELECT pg_reload_conf();  -- for pg_hba.conf changes
RESTART REQD: shared_preload_libraries changes require full server restart
```

---

*Document prepared for reference by Gerald C. Penna — Senior DBA, PG Analyzer project.*
*All feature data based on pg-insights v0.1 analysis (Next.js, single DATABASE_URL, no auth layer).*
