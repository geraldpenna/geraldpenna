-- Create a dedicated read-only monitoring role for pganalyze-dashboard.
-- Run as superuser against the target database.

CREATE ROLE pganalyze_ro WITH LOGIN PASSWORD 'CHANGE_ME_USE_VAULT';

-- Grant connection
GRANT CONNECT ON DATABASE :DBNAME TO pganalyze_ro;

-- Schema usage
GRANT USAGE ON SCHEMA public TO pganalyze_ro;

-- pg_monitor includes access to pg_stat_statements, pg_stat_activity, etc.
GRANT pg_monitor TO pganalyze_ro;

-- pg_stat_statements (requires the extension)
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Grant access to all current and future tables in public schema (read-only)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pganalyze_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO pganalyze_ro;

-- Confirm
SELECT rolname, rolcanlogin, rolsuper FROM pg_roles WHERE rolname = 'pganalyze_ro';
