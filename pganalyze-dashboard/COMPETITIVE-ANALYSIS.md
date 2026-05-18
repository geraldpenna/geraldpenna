# PG Analyzer — Competitive Analysis

## Positioning

PG Analyzer is a **self-hosted, enterprise-grade PostgreSQL monitoring dashboard** targeting
teams that need more than a basic viewer but don't want the cost or data-sharing concerns of
a SaaS product like pganalyze.com.

**Primary competition benchmarked:** pg-insights (Next.js, single-DB, no auth, no history)

---

## Feature Gap Summary

| Category | pg-insights | PG Analyzer |
|---|---|---|
| Authentication | ✗ | ✓ JWT + roles |
| Multi-database | ✗ | ✓ Unlimited |
| Historical metrics | ✗ | ✓ 30-day time-series |
| Alerting | ✗ | ✓ Email + Webhook |
| EXPLAIN visualizer | ✗ | ✓ Cost heatmap tree |
| Lock detection | ✗ | ✓ Full blocking chain |
| Replication lag | ✗ | ✓ Per-standby |
| Wraparound risk | ✗ | ✓ XID age tracking |
| Idle-in-transaction | ✗ | ✓ |
| Connection capacity | ✗ | ✓ |
| Docker deploy | ✗ | ✓ One command |

---

## Detailed Feature Comparison

### Security (pg-insights: 0/4 — PG Analyzer: 4/4)

| Feature | pg-insights | PG Analyzer |
|---|---|---|
| JWT login | ✗ | ✓ 8-hour tokens |
| Admin / viewer roles | ✗ | ✓ |
| Change password | ✗ | ✓ Self-service |
| User management | ✗ | ✓ Admin creates users |

**Implication:** pg-insights is an open port — anyone who can reach port 3000 sees everything.
PG Analyzer requires authentication, making it safe to expose on an internal network.

---

### Multi-Database (pg-insights: 0/4 — PG Analyzer: 4/4)

| Feature | pg-insights | PG Analyzer |
|---|---|---|
| Multiple DB instances | ✗ | ✓ Unlimited |
| UI database switcher | ✗ | ✓ Color-coded sidebar |
| Per-DB connection health | ✗ | ✓ OK/Error badge |
| Per-DB SSL config | ✗ | ✓ |

**Implication:** A team managing 10 Postgres databases needs 10 separate pg-insights deployments.
PG Analyzer manages all of them from one UI.

---

### Monitoring Depth (pg-insights: ~8/30 — PG Analyzer: 30/30)

pg-insights covers the basics: overview stats, query list, table list, index list, activity, vacuum.

PG Analyzer adds:

- **Lock blocking chains** — blocked PID, blocking PID, both queries, duration
- **Replication monitoring** — write/flush/replay lag per standby, primary/replica detection
- **Connection capacity bar** — visual % of max_connections with warning thresholds
- **Idle-in-transaction detection** — sessions holding open transactions
- **Wait event analysis** — grouped by wait_event_type with counts
- **Table I/O cache hit ratios** — heap and index cache % per table
- **Tables needing maintenance** — auto-flags based on dead tuple % and vacuum history
- **Duplicate index detection** — groups indexes sharing the same indkey
- **Missing index candidates** — high seq-scan tables ranked by seq_tup_read
- **Index bloat estimation** — B-tree fill factor analysis
- **Live vacuum progress** — pg_stat_progress_vacuum with % complete bar
- **Autovacuum threshold ranking** — % toward vacuum trigger per table
- **Transaction ID wraparound risk** — XID age vs freeze_max_age per database
- **Background writer stats** — checkpoint counts, buffer write breakdown
- **Temp file spill tracking** — work_mem pressure indicator
- **Deadlock count** — highlighted red when non-zero
- **Server configuration viewer** — 12 key GUC parameters on Overview

---

### Historical Metrics (pg-insights: 0/7 — PG Analyzer: 7/7)

pg-insights is **point-in-time only** — refresh the page and the previous values are gone.

PG Analyzer collects every 5 minutes and retains 30 days:

| Metric | Chart |
|---|---|
| Cache hit ratio | Line chart, 80–100% domain |
| Total / active connections | Dual-line chart |
| Tuple inserts / updates / deletes | Multi-line chart |
| Transaction commits / rollbacks | Dual-line chart |
| Database size (bytes) | Area chart |

Time windows: **3h / 6h / 24h / 48h / 7d**

**Implication:** When the on-call engineer asks "was cache hit degraded at 2am?" pg-insights
cannot answer. PG Analyzer can show exactly what happened.

---

### Alerting (pg-insights: 0/7 — PG Analyzer: 7/7)

pg-insights has no alerting. You find problems by looking at the dashboard.

PG Analyzer fires alerts automatically:

| Capability | Detail |
|---|---|
| Configurable rules | Any metric, any operator (<, >, <=, >=), any threshold |
| Severity levels | warning / critical |
| Auto-resolve | Alert closes when metric recovers |
| Email | nodemailer via SMTP_URL env var |
| Webhook | HTTP POST — Slack, PagerDuty, OpsGenie, Teams compatible |
| Event history | Full audit trail of fired/resolved events with timestamps |
| Per-DB or global | Rule can target one database or all registered databases |

**Example rules:**
- `cache_hit_pct < 95` → warning → Slack webhook
- `active_conns > 80` → critical → PagerDuty webhook + email
- `deadlocks > 0` → critical → email alert

---

### EXPLAIN Visualizer (pg-insights: 0 — PG Analyzer: full)

pg-insights has no query plan analysis beyond showing the raw query text.

PG Analyzer provides:

- **Visual plan tree** — indented node hierarchy, collapsible
- **Cost heatmap** — green (low) → yellow (medium) → red (high cost nodes)
- **Actual vs estimated rows** — highlighted red when ratio > 10x (bad planner estimate)
- **EXPLAIN ANALYZE** — actual timing, loops, shared/temp block counts
- **Per-node details** — Index Name, Index Cond, Filter, Join Type
- **Temp block warning** — flags work_mem spills inside individual nodes
- **Planning time / Execution time** — summary bar at top
- **Raw JSON toggle** — collapsible raw EXPLAIN FORMAT JSON output
- **Safety guard** — only SELECT/WITH queries accepted (no DDL/DML risk)

**Implication:** A slow query investigation in pg-insights requires copy-pasting into psql
and manually reading EXPLAIN output. PG Analyzer does it in the browser with visual emphasis
on the expensive nodes.

---

## Target Customer Segments

### Segment 1 — Small / Mid Engineering Teams
- 1–10 Postgres databases
- No dedicated DBA
- Need alerting + EXPLAIN to catch issues proactively
- **Pitch:** "pg-insights shows you what's happening. PG Analyzer tells you when something goes wrong."

### Segment 2 — Enterprises with a DBA Team
- 10–100+ Postgres databases across environments
- Existing DBA staff who know what to look for
- Need multi-DB support, historical trending, LDAP/SSO
- **Pitch:** "One dashboard, all your databases, with the depth a senior DBA demands."

### Segment 3 — Oracle / Postgres Migration Shops
- Currently on Oracle, moving to Postgres
- Used to AWR/ASH-level visibility
- pg-insights looks thin compared to Oracle Enterprise Manager
- **Pitch:** "The Postgres monitoring you'd expect from an enterprise DBA tool."

---

## Competitive Moat

1. **Built by a practitioner** — 25+ years Oracle/Postgres DBA experience. Every feature
   solves a real production problem, not a demo scenario.

2. **Wraparound and VACUUM depth** — Most lightweight tools ignore XID wraparound risk and
   autovacuum threshold analysis. These are the issues that cause catastrophic Postgres outages.

3. **Self-hosted + no telemetry** — Enterprise security teams will not approve SaaS tools
   that query production databases from outside the network. PG Analyzer never phones home.

4. **Multi-DB from day one** — The architecture is multi-tenant at the core. Adding a new
   database is a UI operation, not a new deployment.

5. **EXPLAIN in the browser** — Reduces the friction of query analysis from "ssh to server,
   run psql, paste output into terminal" to "paste query, click button."

---

## Pricing Strategy

| Tier | Price | Target |
|---|---|---|
| Community | Free (self-hosted) | Individual DBAs, small teams |
| Pro | $49/mo (hosted) | Teams of 3–20, managed hosting |
| Enterprise | Custom | 20+ users, air-gap, Oracle add-on, SLA |

**Freemium rationale:** The free self-hosted tier drives adoption and word-of-mouth among DBAs.
Conversion to Pro happens when teams want managed hosting, longer retention, or SSO.

---

## Roadmap Differentiators (Next Phases)

- **Oracle DB monitoring** — Gerald's primary expertise; no competitor covers both Oracle and Postgres
- **AWS RDS / Aurora integration** — CloudWatch metrics side-by-side with pg stats
- **Azure Flex Server integration** — Native Azure monitoring API + pg stats
- **Query regression detection** — Alert when a specific query's avg time increases > X%
- **Automated VACUUM recommendations** — Specific `ALTER TABLE` commands to tune autovacuum per table
- **Index advisor** — Suggest missing indexes based on slow query patterns
- **Slack bot** — Query the dashboard from Slack (`/pganalyzer slow-queries`)
