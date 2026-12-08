import { revisionId, slug } from './core.js';

const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const one = (db, query, ...args) => db.prepare(query).bind(...args).first();
const many = async (db, query, ...args) => (await db.prepare(query).bind(...args).all()).results;
const siteSummary = `SELECT s.*,
  (SELECT id FROM revisions WHERE site=s.id ORDER BY created DESC,rowid DESC LIMIT 1) AS latest,
  (SELECT max(created) FROM revisions WHERE site=s.id) AS updatedAt,
  (SELECT count(*) FROM revisions WHERE site=s.id) AS revisionCount
  FROM sites s`;

export const presentSite = ({ trashed_at, instance_id, ...site }) => ({
  ...site, trashedAt: trashed_at ?? null, instanceId: instance_id ?? null,
});
const storedSite = (db, id) => one(db, 'SELECT * FROM sites WHERE id=?', id);

export async function siteLifecycleAvailable(db) {
  return Boolean(await one(db, "SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='site_trash_delete'"));
}

export async function workspaceSite(db, id) {
  const site = await storedSite(db, id);
  return site?.trashed_at ? null : site;
}

export async function requireWorkspaceSite(db, id) {
  if (!slug(id)) throw problem('Site invalide.');
  const site = await workspaceSite(db, id);
  if (!site) throw problem('Site introuvable.', 404);
  return site;
}

export function archiveConflict(error) {
  return !error?.status && error?.message?.includes('site dans la corbeille') === true;
}

async function requireLifecycle(db) {
  if (!await siteLifecycleAvailable(db)) {
    throw problem('La corbeille sera disponible après la migration du Control Center.', 503);
  }
}

export async function listWorkspaceSites(db) {
  const trashAvailable = await siteLifecycleAvailable(db);
  const items = await many(db, siteSummary + (trashAvailable ? ' WHERE s.trashed_at IS NULL' : '') +
    ' ORDER BY s.name COLLATE NOCASE,s.id');
  return { sites: items.map(presentSite), trashAvailable };
}

export async function listTrashedSites(db) {
  await requireLifecycle(db);
  const items = await many(db, siteSummary + ' WHERE s.trashed_at IS NOT NULL ORDER BY s.trashed_at DESC,s.id');
  return { sites: items.map(presentSite) };
}

function confirmTarget(input) {
  const { site, instanceId, generation, confirm } = input ?? {};
  if (!slug(site) || !revisionId(instanceId) || confirm !== true || !Number.isSafeInteger(generation) || generation < 0) {
    throw problem('Confirmez l’action sur le site sélectionné.');
  }
  return { site, instanceId, generation };
}

async function unavailableTarget(db, id) {
  if (!await storedSite(db, id)) throw problem('Site introuvable.', 404);
  throw problem('Le site a changé. Actualisez le dossier avant de confirmer l’action.', 409);
}

export async function trashSite(db, input, at = Date.now()) {
  const { site, instanceId, generation } = confirmTarget(input);
  await requireLifecycle(db);
  const saved = await one(db, `UPDATE sites SET trashed_at=?,active=NULL,generation=generation+1,health='corbeille'
    WHERE id=? AND instance_id=? AND generation=? AND trashed_at IS NULL RETURNING *`, at, site, instanceId, generation);
  if (!saved) await unavailableTarget(db, site);
  return { site: presentSite(saved) };
}

export async function restoreTrashedSite(db, input) {
  const { site, instanceId, generation } = confirmTarget(input);
  await requireLifecycle(db);
  let saved;
  try {
    saved = await one(db, `UPDATE sites SET trashed_at=NULL,generation=generation+1,health='hors ligne'
      WHERE id=? AND instance_id=? AND generation=? AND trashed_at IS NOT NULL RETURNING *`, site, instanceId, generation);
  } catch (error) {
    if (error?.message?.includes('quota sites')) {
      throw problem('Les cinq emplacements sont occupés. Placez un site dans la corbeille pour restaurer ce dossier.', 409);
    }
    throw error;
  }
  if (!saved) await unavailableTarget(db, site);
  return { site: presentSite(saved) };
}

export async function deleteTrashedSite(db, input) {
  const { site, instanceId, generation } = confirmTarget(input);
  const { confirmName } = input;
  if (typeof confirmName !== 'string' || !confirmName || confirmName.length > 80) {
    throw problem('Recopiez le nom exact du site pour confirmer la suppression.');
  }
  await requireLifecycle(db);
  const target = await storedSite(db, site);
  if (!target) throw problem('Site introuvable.', 404);
  if (!target.trashed_at) throw problem('Placez ce site dans la corbeille avant de le supprimer définitivement.', 409);
  if (target.name !== confirmName) throw problem('Le nom saisi diffère du nom exact du site.');
  const removed = await one(db, `DELETE FROM sites WHERE id=? AND instance_id=? AND generation=? AND name=?
    AND trashed_at IS NOT NULL RETURNING id,name`, site, instanceId, generation, confirmName);
  if (!removed) await unavailableTarget(db, site);
  return { site: removed };
}

export async function siteBackup(db, id = null) {
  if (id !== null && !slug(id)) throw problem('Site invalide.');
  const statements = ['SELECT * FROM sites', 'SELECT * FROM revisions', 'SELECT * FROM reviews', 'SELECT * FROM events'];
  const bySite = [' WHERE id=?', ' WHERE site=?', ' WHERE revision IN (SELECT id FROM revisions WHERE site=?)', ' WHERE site=?'];
  const activeSites = id === null && await siteLifecycleAvailable(db)
    ? [' WHERE trashed_at IS NULL', ' WHERE site IN (SELECT id FROM sites WHERE trashed_at IS NULL)',
      ' WHERE revision IN (SELECT r.id FROM revisions r JOIN sites s ON s.id=r.site WHERE s.trashed_at IS NULL)',
      ' WHERE site IN (SELECT id FROM sites WHERE trashed_at IS NULL)']
    : [];
  const [sites, revisions, reviews, events] = await db.batch(statements.map((query, index) => {
    if (id !== null) return db.prepare(query + bySite[index]).bind(id);
    return db.prepare(query + (activeSites[index] ?? ''));
  }));
  if (id !== null && sites.results.length !== 1) throw problem('Site introuvable.', 404);
  return { format: 'wsc-backup-1', sites: sites.results, revisions: revisions.results, reviews: reviews.results, events: events.results };
}
