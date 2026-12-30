"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.today = exports.planMode = void 0;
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
const security_env_util_1 = require("../../common/utils/security-env.util");
const receiver_1 = require("./receiver");
const query_1 = require("./query");
exports.planMode = { on: 2, off: 3 };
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
    const legacy = process.env.DRAMA_REPORT_SETTINGS_KEY?.trim();
    if (legacy) {
        const bytes = Buffer.from(legacy, 'base64');
        if (bytes.length !== 32)
            throw new common_1.ServiceUnavailableException('上报密钥格式无效');
        return bytes;
    }
    return Buffer.from((0, node_crypto_1.hkdfSync)('sha256', (0, security_env_util_1.assertStrongSecret)('APP_SECRET'), 'short-drama-api', 'drama-report/credentials/v1', 32));
}
function keyAvailable() {
    try {
        secret();
        return true;
    }
    catch {
        return false;
    }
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
function decrypt(value, binding) {
    const data = Buffer.from(value, 'base64');
    const decipher = (0, node_crypto_1.createDecipheriv)('aes-256-gcm', secret(), data.subarray(0, 12));
    decipher.setAAD(Buffer.from(binding));
    decipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([
        decipher.update(data.subarray(28)),
        decipher.final(),
    ]).toString('utf8');
}
function restricted() {
    return !!process.env.DRAMA_REPORT_ALLOWED_BASES?.trim();
}
function storedBase(row, target) {
    const preset = allowedBases().find((v) => (0, config_1.digest)(v) === target);
    if (preset)
        return preset;
    if (restricted() || !row.token_cipher?.startsWith('v2.'))
        return '';
    try {
        const value = (0, receiver_1.manualBase)(decrypt(row.token_cipher.split('.')[1], 'base:' + target));
        return (0, config_1.digest)(value) === target ? value : '';
    }
    catch {
        return '';
    }
}
async function settings(db) {
    const [row] = await (0, query_1.query)(db, 'SELECT * FROM drama_report_settings WHERE id=1');
    if (!row)
        throw new common_1.ServiceUnavailableException('请执行 22_drama_report_settings.sql');
    const fallback = (0, config_1.destination)();
    const target = row.target ?? fallback.target;
    const base = storedBase(row, target);
    const configuredPlan = (row.paused === exports.planMode.on || row.paused === exports.planMode.off) &&
        (0, config_1.validPlan)(row.daily_limit, row.interval_seconds);
    return {
        base,
        target,
        enabled: !!base && !!row.token_cipher,
        scope: fallback.scope,
        dailyLimit: configuredPlan ? row.daily_limit : config_1.automaticPlan.dailyLimit,
        intervalSeconds: configuredPlan
            ? row.interval_seconds
            : config_1.automaticPlan.intervalSeconds,
        paused: !configuredPlan || row.paused !== exports.planMode.on,
        revision: row.revision,
        cipher: row.token_cipher,
    };
}
function credentials(s) {
    const manual = !allowedBases().includes(s.base);
    if (!s.base ||
        (0, config_1.digest)(s.base) !== s.target ||
        (manual &&
            (restricted() ||
                !s.cipher?.startsWith('v2.') ||
                (0, receiver_1.manualBase)(s.base) !== s.base)))
        throw new common_1.BadRequestException('请核对上报地址、服务器允许列表和加密密钥');
    if (!s.cipher)
        throw new common_1.BadRequestException('请在接收方设置中配置令牌');
    try {
        const value = s.cipher.startsWith('v2.')
            ? s.cipher.split('.')[2]
            : s.cipher;
        const token = decrypt(value, s.base);
        return {
            base: s.base,
            target: s.target,
            scope: s.scope,
            token,
            manual,
        };
    }
    catch {
        throw new common_1.ServiceUnavailableException('无法读取上报令牌，请检查服务器加密密钥');
    }
}
async function publicSettings(db) {
    const s = await settings(db);
    const bases = allowedBases();
    const manual = s.base && !bases.includes(s.base) ? s.base : null;
    if (manual)
        bases.push(manual);
    return {
        manualEntry: !restricted(),
        restricted: restricted(),
        allEpisodesFree: true,
        base: s.base,
        allowedBases: bases.map((url) => ({
            value: url,
            label: url,
        })),
        tokenConfigured: !!s.cipher,
        keyConfigured: keyAvailable(),
        enabled: s.enabled,
        scope: s.scope,
        mediaHosts: (0, config_1.reportMediaHosts)(),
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
        !Number.isInteger(input.revision) ||
        (input.token !== undefined && typeof input.token !== 'string')) {
        throw new common_1.BadRequestException('请检查上报地址、令牌和设置版本');
    }
    const old = await settings(db);
    if (old.revision !== input.revision)
        throw new common_1.ConflictException('设置已变更，请重新打开设置');
    const presets = allowedBases();
    const requested = input.base.trim().replace(/\/+$/, '');
    const selected = presets.find((b) => b === requested || (0, config_1.digest)(b) === requested) ||
        (requested === old.base || requested === old.target ? old.base : '');
    const base = selected || (0, receiver_1.manualBase)(requested);
    const manual = !presets.includes(base);
    if (manual && restricted())
        throw new common_1.BadRequestException('上报地址不在服务器允许列表中');
    const target = (0, config_1.digest)(base);
    const changed = target !== old.target || !old.base;
    const token = input.token?.trim();
    if (changed && !token)
        throw new common_1.BadRequestException('切换地址时必须同时填写新令牌');
    if (!token && !old.cipher)
        throw new common_1.BadRequestException('请填写上报令牌');
    if (token &&
        (!/^[\x21-\x7e]+$/.test(token.replace(/^Bearer /i, '')) ||
            token.length > 8192))
        throw new common_1.BadRequestException('令牌格式无效');
    let cipher = old.cipher;
    if (token) {
        const sealed = encrypt(token, base);
        if (manual) {
            await (0, receiver_1.resolveReceiver)(new URL(base).hostname);
            cipher = ['v2', encrypt(base, 'base:' + target), sealed].join('.');
        }
        else
            cipher = sealed;
    }
    const result = await (0, query_1.query)(db, `UPDATE drama_report_settings SET target=?,token_cipher=?,paused=?,daily_limit=?,interval_seconds=?,updated_by=?,
    revision=revision+1 WHERE id=1 AND revision=?
    AND (target <=> ? OR NOT EXISTS (
      SELECT 1 FROM drama_report r WHERE r.target=drama_report_settings.target
      AND r.state IN ('requested','uploading','auto_uploading')
    ))`, [
        target,
        cipher,
        changed || old.paused || token ? exports.planMode.off : exports.planMode.on,
        changed ? config_1.automaticPlan.dailyLimit : old.dailyLimit,
        changed ? config_1.automaticPlan.intervalSeconds : old.intervalSeconds,
        adminId,
        input.revision,
        target,
    ]);
    if (!result.affectedRows)
        throw new common_1.ConflictException('设置已变更或正在上传，请在上传结束后重新打开设置');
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
async function reserve(db, s, id, automatic) {
    await db.startTransaction();
    try {
        const [current] = await (0, query_1.query)(db, 'SELECT revision FROM drama_report_settings WHERE id=1 FOR UPDATE');
        if (!current ||
            current.revision !== s.revision ||
            (automatic && s.paused)) {
            await db.rollbackTransaction();
            return false;
        }
        if (!automatic) {
            await db.commitTransaction();
            return true;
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