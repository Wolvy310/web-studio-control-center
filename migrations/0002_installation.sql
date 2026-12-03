CREATE TABLE IF NOT EXISTS installation_state (id INTEGER PRIMARY KEY CHECK(id=1), schema_version INTEGER NOT NULL, cron_at INTEGER NOT NULL DEFAULT 0, cron_result TEXT NOT NULL DEFAULT 'jamais exécuté');
CREATE TABLE IF NOT EXISTS maintenance_policy(site TEXT PRIMARY KEY REFERENCES sites(id), auto_rollback INTEGER NOT NULL CHECK(auto_rollback IN (0,1)));
INSERT INTO installation_state(id,schema_version) VALUES(1,2) ON CONFLICT(id) DO UPDATE SET schema_version=excluded.schema_version WHERE installation_state.schema_version=1;
