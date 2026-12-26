"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.nextScanDelay = nextScanDelay;
exports.scanChanges = scanChanges;
const query_1 = require("./query");
const node_crypto_1 = require("node:crypto");
const config_1 = require("./config");
const source_1 = require("./source");
const PAGE = 50;
const stages = [
    'series',
    'episodes',
    'episode_urls',
    'series_genre_options',
    'dictionary',
];
const fmt = '%Y-%m-%d %H:%i:%s.%f';
const stamp = '%Y%m%d%H%i%s';
function nextScanDelay(utcSeconds) {
    return 21600 - (utcSeconds % 21600);
}
async function begin(db, scope, rules, previous) {
    const full = !previous || previous.scope !== scope || previous.rules !== rules;
    const [clock] = await (0, query_1.query)(db, `SELECT DATE_FORMAT(NOW(6),'${fmt}') started,
    DATE_FORMAT(LEAST(NOW(6)-INTERVAL 3 DAY,CAST(? AS DATETIME(6))-INTERVAL 1 MINUTE),'${fmt}') since_time,
    (SELECT COALESCE(MAX(id),0) FROM series) high`, [previous?.start || '9999-01-01 00:00:00']);
    const indexes = full
        ? []
        : await (0, query_1.query)(db, `SELECT table_name AS tbl FROM information_schema.statistics
    WHERE table_schema=DATABASE() AND table_name IN ('series','episodes','episode_urls','series_genre_options')
      AND index_type='BTREE' AND is_visible='YES'
      GROUP BY table_name,index_name
      HAVING MAX(IF(seq_in_index=1,column_name,NULL))=IF(table_name='series_genre_options','created_at','updated_at')
      AND (COUNT(*)=1 OR MAX(IF(seq_in_index=2,column_name,NULL))='id')`);
    return {
        scope,
        rules,
        stage: full || scope !== 'all' ? 'history' : 'series',
        start: clock.started,
        since: clock.since_time,
        high: Number(clock.high),
        after: 0,
        stamp: clock.since_time,
        indexed: indexes.map((i) => i.tbl),
    };
}
async function windowEnd(db, p) {
    if (p.scope !== 'all' ||
        (p.stage !== 'dictionary' &&
            p.stage !== 'history' &&
            p.indexed.includes(p.stage)))
        return;
    const table = stages.find((t) => t === p.stage && t !== 'dictionary') || 'series';
    const [row] = await (0, query_1.query)(db, `SELECT id FROM ${table} FORCE INDEX(PRIMARY) WHERE id>? ORDER BY id LIMIT 999,1`, [p.after]);
    if (row && (table !== 'series' || Number(row.id) < p.high))
        return Number(row.id);
}
async function candidates(db, p, upper) {
    if (p.stage === 'history') {
        const single = p.scope !== 'all';
        return (0, query_1.query)(db, `SELECT id,id AS series_id,'' AS stamp FROM series
      WHERE is_completed=1 AND is_active=1 AND deleted_at IS NULL AND id<=?
      AND id ${single ? '=' : '>'} ? ORDER BY id LIMIT 50`, [upper ?? p.high, single ? Number(p.scope) : p.after]);
    }
    if (p.stage === 'dictionary') {
        const range = 'updated_at BETWEEN ? AND ?';
        const dates = [p.since, p.start];
        const cats = await (0, query_1.query)(db, `SELECT id,DATE_FORMAT(updated_at,'${stamp}') stamp FROM categories WHERE ` +
            range, dates);
        const opts = await (0, query_1.query)(db, `SELECT id,DATE_FORMAT(updated_at,'${stamp}') stamp FROM filter_options WHERE ` +
            range, dates);
        if (!cats.length && !opts.length)
            return null;
        const latest = [...cats, ...opts].reduce((v, o) => (o.stamp > v ? o.stamp : v), '');
        const catIds = cats.length ? cats.map((v) => v.id) : [0];
        const ids = opts.length ? opts.map((v) => v.id) : [0];
        return (0, query_1.query)(db, `SELECT s.id,s.id AS series_id,? AS stamp FROM series s FORCE INDEX(PRIMARY)
      WHERE s.id>? AND s.id<=? AND s.is_completed=1 AND s.is_active=1 AND s.deleted_at IS NULL
      AND (s.category_id IN (?) OR s.region_option_id IN (?) OR s.language_option_id IN (?)
        OR s.year_option_id IN (?) OR s.status_option_id IN (?)
        OR EXISTS(SELECT 1 FROM series_genre_options g WHERE g.series_id=s.id AND g.option_id IN (?)))
      ORDER BY s.id LIMIT 50`, [latest, p.after, upper ?? p.high, catIds, ids, ids, ids, ids, ids]);
    }
    const table = stages.find((t) => t === p.stage);
    if (!table)
        throw new Error('无效扫描阶段');
    const field = table === 'series_genre_options' ? 'x.created_at' : 'x.updated_at';
    const indexed = p.indexed.includes(table);
    const url = table === 'episode_urls';
    const owner = table === 'series' ? 'x.id' : url ? 'e.series_id' : 'x.series_id';
    const lower = indexed
        ? '(' + field + '>? OR (' + field + '=? AND x.id>?))'
        : 'x.id>? AND ' + field + '>=?';
    const args = indexed ? [p.stamp, p.stamp, p.after] : [p.after, p.since];
    return (0, query_1.query)(db, `SELECT x.id,${owner} AS series_id,DATE_FORMAT(${field},'${fmt}') changed_at,
       DATE_FORMAT(${field},'${stamp}') stamp
    FROM ${table} x ${indexed ? '' : 'FORCE INDEX(PRIMARY)'}
    ${url ? 'LEFT JOIN episodes e ON e.id=x.episode_id' : ''}
    WHERE ${lower} AND ${field}<=? ${upper ? 'AND x.id<=?' : ''} ORDER BY ${indexed ? field + ',' : ''}x.id LIMIT 50`, [...args, p.start, ...(upper ? [upper] : [])]);
}
async function enqueue(db, c, cache, hits) {
    const versions = new Map();
    for (const h of hits) {
        const id = Number(h.series_id);
        const current = versions.get(id);
        if (id > 0 && (current === undefined || current < h.stamp))
            versions.set(id, h.stamp);
    }
    if (!versions.size)
        return;
    const rows = await (0, query_1.query)(db, `SELECT s.id,r.import_key,r.fingerprint,r.state FROM series s
      LEFT JOIN drama_report r ON r.target=? AND r.series_id=s.id
      WHERE s.id IN (?) AND s.is_active=1 AND s.deleted_at IS NULL AND s.is_completed=1`, [c.target, [...versions.keys()]]);
    const fresh = rows.filter((r) => !r.state);
    if (fresh.length) {
        await db.query(`INSERT INTO drama_report(target,series_id,import_key,fingerprint) VALUES ? ON DUPLICATE KEY UPDATE series_id=series_id`, [fresh.map((r) => [c.target, r.id, (0, node_crypto_1.randomUUID)(), (0, config_1.digest)(null)])]);
    }
    const existing = rows.filter((r) => r.state &&
        ![
            'queued',
            'running',
            'requested',
            'uploading',
            'auto_uploading',
        ].includes(r.state));
    if (!existing.length)
        return;
    const cached = await cache.hits(existing
        .filter((r) => r.state === 'success' && versions.get(r.id))
        .map((r) => ({ ...r, stamp: versions.get(r.id) })));
    const check = existing.filter((r) => !cached.has(r.id));
    if (!check.length)
        return;
    const [clock] = await (0, query_1.query)(db, `SELECT DATE_FORMAT(NOW(),'${stamp}') checked_at`);
    const previous = new Map(check.map((r) => [r.id, r]));
    const confirmed = [];
    for (const s of await (0, source_1.loadSeries)(db, check.map((r) => r.id))) {
        const old = previous.get(s.id);
        const fingerprint = (0, config_1.digest)([s, c.rules]);
        if (fingerprint === old.fingerprint) {
            if (old.state === 'success')
                confirmed.push(old);
            continue;
        }
        await db.query(`UPDATE drama_report SET fingerprint=?,state='queued',failures=0,next_try=NOW(),message='检测到变更'
       WHERE target=? AND series_id=? AND state NOT IN ('running','queued','requested','uploading','auto_uploading') AND fingerprint=?`, [fingerprint, c.target, s.id, old.fingerprint]);
    }
    await cache.remember(confirmed, clock.checked_at);
}
async function scanChanges(db, c, cache) {
    const [row] = await (0, query_1.query)(db, `SELECT cursor_json,next_scan<=NOW() AS due FROM drama_report_scan WHERE target=?`, [c.target]);
    if (!row)
        await db.query('INSERT IGNORE INTO drama_report_scan(target) VALUES (?)', [
            c.target,
        ]);
    let p = typeof row?.cursor_json === 'string'
        ? JSON.parse(row.cursor_json)
        : (row?.cursor_json ?? undefined);
    const rules = (0, config_1.digest)(c.rules);
    if (!p || p.scope !== c.scope || p.rules !== rules || p.stage === 'idle') {
        if (p && p.scope === c.scope && p.rules === rules && Number(row.due) !== 1)
            return;
        p = await begin(db, c.scope, rules, p);
    }
    const end = Date.now() + 1500;
    for (let n = 0; n < 12 && Date.now() < end; n++) {
        p.upper ??= await windowEnd(db, p);
        const page = await candidates(db, p, p.upper);
        const hits = page ?? [];
        await enqueue(db, c, cache, hits);
        const last = hits.at(-1);
        if (last) {
            p.after = Number(last.id);
            if (last.changed_at)
                p.stamp = last.changed_at;
        }
        if (page && hits.length < PAGE && p.upper) {
            p.after = p.upper;
            delete p.upper;
        }
        else if (hits.length < PAGE) {
            delete p.upper;
            if (p.stage === 'history' || p.stage === 'dictionary') {
                p.stage = 'idle';
                const [clock] = await (0, query_1.query)(db, 'SELECT TIME_TO_SEC(TIME(UTC_TIMESTAMP())) AS utc_seconds');
                await db.query(`UPDATE drama_report_scan SET cursor_json=?,last_id=0,completed_at=NOW(),
          next_scan=DATE_ADD(NOW(),INTERVAL ? SECOND) WHERE target=?`, [
                    JSON.stringify(p),
                    nextScanDelay(Number(clock.utc_seconds)),
                    c.target,
                ]);
                return;
            }
            p.stage = stages[stages.indexOf(p.stage) + 1];
            p.after = 0;
            p.stamp = p.since;
        }
        await db.query('UPDATE drama_report_scan SET cursor_json=?,last_id=? WHERE target=?', [JSON.stringify(p), p.after, c.target]);
    }
}
//# sourceMappingURL=scan.js.map