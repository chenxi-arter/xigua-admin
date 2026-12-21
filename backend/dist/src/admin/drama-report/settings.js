"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.today = void 0;
exports.allowedBases = allowedBases;
exports.settings = settings;
exports.credentials = credentials;
exports.publicSettings = publicSettings;
exports.changeSettings = changeSettings;
exports.usage = usage;
exports.reserve = reserve;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const config_1 = require("./config");
const query_1 = require("./query");
function allowedBases() {
    const bases = [
        (0, config_1.destination)().base,
        ...(process.env.DRAMA_REPORT_ALLOWED_BASES || '').split(','),
    ];
    return [
        ...new Set(bases
            .map((v) => v.trim().replace(/\/+$/, ''))
            .filter((v) => {
            try {
                const u = new URL(v);
                return (v.length <= 512 &&
                    u.protocol === 'https:' &&
                    !u.username &&
                    !u.password &&
                    !u.search &&
                    !u.hash &&
                    u.href.replace(/\/+$/, '') === v);
            }
            catch {
                return false;
            }
        })),
    ];
}
function secret() {
    const bytes = Buffer.from(process.env.DRAMA_REPORT_SETTINGS_KEY || '', 'base64');
    if (bytes.length !== 32)
        throw new common_1.ServiceUnavailableException('请先在服务器配置独立的上报加密密钥');
    return bytes;
}
function encrypt(token, base) {
    const iv = (0, node_crypto_1.randomBytes)(12);
    const cipher = (0, node_crypto_1.createCipheriv)('aes-256-gcm', secret(), iv);
    cipher.setAAD(Buffer.from(base));
    const ciphertext = Buffer.concat([
        cipher.update(token, 'utf8'),
        cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}
async function settings(db) {
    const [row] = await (0, query_1.query)(db, 'SELECT * FROM drama_report_settings WHERE id=1');
    if (!row)
        throw new common_1.ServiceUnavailableException('请执行 22_drama_report_settings.sql');
    const fallback = (0, config_1.destination)();
    const target = row.target ?? fallback.target;
    const base = allowedBases().find((b) => (0, config_1.digest)(b) === target) ?? '';
    return {
        base,
        target,
        enabled: fallback.enabled,
        scope: fallback.scope,
        dailyLimit: row.daily_limit,
        intervalSeconds: row.interval_seconds,
        paused: !!row.paused,
        revision: row.revision,
        cipher: row.token_cipher,
    };
}
function credentials(s) {
    if (!allowedBases().includes(s.base))
        throw new common_1.BadRequestException('上报地址不在服务器允许列表中');
    if (!s.cipher)
        throw new common_1.BadRequestException('请由超级管理员配置上报令牌');
    try {
        const data = Buffer.from(s.cipher, 'base64');
        const decipher = (0, node_crypto_1.createDecipheriv)('aes-256-gcm', secret(), data.subarray(0, 12));
        decipher.setAAD(Buffer.from(s.base));
        decipher.setAuthTag(data.subarray(12, 28));
        const token = Buffer.concat([
            decipher.update(data.subarray(28)),
            decipher.final(),
        ]).toString('utf8');
        return { base: s.base, target: s.target, scope: s.scope, token };
    }
    catch {
        throw new common_1.ServiceUnavailableException('无法读取上报令牌，请检查服务器加密密钥');
    }
}
async function publicSettings(db) {
    const s = await settings(db);
    const bases = allowedBases();
    return {
        allEpisodesFree: true,
        base: s.base ? s.target : '',
        allowedBases: bases.map((url, index) => ({
            value: (0, config_1.digest)(url),
            label: (url === (0, config_1.destination)().base ? '默认地址' : '备用地址 ' + index) +
                ' · ' +
                new URL(url).hostname.slice(0, 3) +
                '… · ' +
                (0, config_1.digest)(url).slice(0, 8),
        })),
        tokenConfigured: !!s.cipher,
        keyConfigured: Buffer.from(process.env.DRAMA_REPORT_SETTINGS_KEY || '', 'base64')
            .length === 32,
        dailyLimit: s.dailyLimit,
        intervalSeconds: s.intervalSeconds,
        paused: s.paused,
        revision: s.revision,
    };
}
async function changeSettings(db, input, adminId) {
    if (!input ||
        typeof input.base !== 'string' ||
        typeof input.paused !== 'boolean' ||
        !Number.isInteger(input.dailyLimit) ||
        input.dailyLimit < 1 ||
        input.dailyLimit > 100000 ||
        !Number.isInteger(input.intervalSeconds) ||
        input.intervalSeconds < 0 ||
        input.intervalSeconds > 86400 ||
        !Number.isInteger(input.revision) ||
        (input.token !== undefined && typeof input.token !== 'string')) {
        throw new common_1.BadRequestException('请检查每日部数、上报间隔和设置版本');
    }
    const base = allowedBases().find((b) => (0, config_1.digest)(b) === input.base);
    if (!base)
        throw new common_1.BadRequestException('请选择服务器允许的 HTTPS 地址');
    const old = await settings(db);
    if (old.revision !== input.revision)
        throw new common_1.ConflictException('设置已变更，请重新打开设置');
    const changed = input.base !== old.target;
    const token = input.token?.trim();
    if (changed && !token)
        throw new common_1.BadRequestException('切换地址时必须同时填写新令牌');
    if (token &&
        (!/^[\x21-\x7e]+$/.test(token.replace(/^Bearer /i, '')) ||
            token.length > 8192))
        throw new common_1.BadRequestException('令牌格式无效');
    const cipher = token ? encrypt(token, base) : old.cipher;
    const result = await (0, query_1.query)(db, `UPDATE drama_report_settings SET target=?,token_cipher=?,daily_limit=?,
    interval_seconds=?,paused=?,updated_by=?,revision=revision+1 WHERE id=1 AND revision=?`, [
        input.base,
        cipher,
        input.dailyLimit,
        input.intervalSeconds,
        changed || input.paused ? 1 : 0,
        adminId,
        input.revision,
    ]);
    if (!result.affectedRows)
        throw new common_1.ConflictException('设置已变更，请重新打开设置');
    return publicSettings(db);
}
exports.today = 'DATE(UTC_TIMESTAMP()+INTERVAL 8 HOUR)';
async function usage(db, s) {
    const [row] = await (0, query_1.query)(db, `SELECT
    (SELECT COUNT(*) FROM drama_report_daily WHERE target=? AND report_day=${exports.today}) used,
    COALESCE(TIMESTAMPDIFF(SECOND,(SELECT MAX(started_utc) FROM drama_report_daily WHERE target=?),UTC_TIMESTAMP(3)),86400) elapsed`, [s.target, s.target]);
    return {
        dailyLimit: s.dailyLimit,
        used: Number(row.used),
        intervalSeconds: s.intervalSeconds,
        waitSeconds: Math.max(0, s.intervalSeconds - Number(row.elapsed)),
        paused: s.paused,
    };
}
async function reserve(db, s, id) {
    await db.startTransaction();
    try {
        const [current] = await (0, query_1.query)(db, 'SELECT revision FROM drama_report_settings WHERE id=1 FOR UPDATE');
        if (!current || current.revision !== s.revision || s.paused) {
            await db.rollbackTransaction();
            return false;
        }
        const result = await (0, query_1.query)(db, `INSERT INTO drama_report_daily(target,report_day,series_id,started_utc)
      SELECT ?,${exports.today},?,UTC_TIMESTAMP(3) FROM DUAL
      WHERE COALESCE(TIMESTAMPDIFF(SECOND,(SELECT MAX(started_utc) FROM drama_report_daily WHERE target=?),UTC_TIMESTAMP(3)),86400)>=?
      AND ((SELECT COUNT(*) FROM drama_report_daily WHERE target=? AND report_day=${exports.today}) < ?
      OR EXISTS(SELECT 1 FROM drama_report_daily WHERE target=? AND report_day=${exports.today} AND series_id=?))
      ON DUPLICATE KEY UPDATE started_utc=UTC_TIMESTAMP(3)`, [
            s.target,
            id,
            s.target,
            s.intervalSeconds,
            s.target,
            s.dailyLimit,
            s.target,
            id,
        ]);
        await db.commitTransaction();
        return result.affectedRows > 0;
    }
    catch (error) {
        await db.rollbackTransaction();
        throw error;
    }
}
//# sourceMappingURL=settings.js.map