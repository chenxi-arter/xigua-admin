"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.digest = exports.CategoryGap = exports.StopBatch = exports.RemoteFailure = exports.Pending = void 0;
exports.destination = destination;
exports.connection = connection;
exports.configuration = configuration;
const node_crypto_1 = require("node:crypto");
class Pending extends Error {
}
exports.Pending = Pending;
class RemoteFailure extends Error {
}
exports.RemoteFailure = RemoteFailure;
class StopBatch extends RemoteFailure {
}
exports.StopBatch = StopBatch;
class CategoryGap extends Pending {
}
exports.CategoryGap = CategoryGap;
const digest = (value) => (0, node_crypto_1.createHash)('sha256').update(JSON.stringify(value)).digest('hex');
exports.digest = digest;
function destination() {
    const base = (process.env.REMOTE_API_BASE || '').trim().replace(/\/+$/, '');
    return {
        base,
        target: (0, exports.digest)(base),
        scope: process.env.DRAMA_REPORT_SCOPE || '',
        enabled: process.env.APP_PROCESS_ROLE === 'admin' &&
            process.env.DRAMA_REPORT_ENABLED === 'true',
    };
}
function connection(token) {
    const { base, target, scope } = destination();
    const url = new URL(base);
    if (url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.search ||
        url.hash)
        throw new Error('REMOTE_API_BASE 需要 HTTPS 地址');
    if (token && /[\r\n]/.test(token))
        throw new Error('令牌必须为单行');
    if (!token)
        throw new Error('缺少令牌');
    return { base, target, scope, token };
}
function configuration(current) {
    const { base, target, scope, token } = current;
    const env = process.env;
    if (scope !== 'all' &&
        !(/^[1-9]\d*$/.test(scope) && Number.isSafeInteger(+scope)))
        throw new Error('请设置 DRAMA_REPORT_SCOPE 为本地系列 ID 或 all');
    const site = env.REMOTE_SOURCE_SITE?.trim().toLowerCase();
    if (!site || site.length > 32)
        throw new Error('请配置 REMOTE_SOURCE_SITE');
    const updatePath = env.REMOTE_DRAMA_UPDATE_PATH || '';
    if (updatePath &&
        (!/^\/drama\/[\w-]+$/.test(updatePath) || updatePath === '/drama/create'))
        throw new Error('主剧更新路径无效');
    const num = (name, min, max = 2147483647) => {
        const raw = env['REMOTE_' + name]?.trim();
        if (!raw || !/^\d+$/.test(raw) || +raw < min || +raw > max)
            throw new Error('请检查 REMOTE_' + name);
        return +raw;
    };
    const business = {
        source_type: 1,
        content_type: num('CONTENT_TYPE', 1, 4),
        price_per_episode: 1,
        trial_enabled: 0,
        trial_episode_num: 1,
        trial_duration_sec: 1,
        is_vip_only: 0,
    };
    const tags = JSON.parse(env.REMOTE_TAG_MAP || '{}');
    const languages = {
        普通话: 'zh',
        国语: 'zh',
        中文: 'zh',
        汉语: 'zh',
        英语: 'en',
        英文: 'en',
        韩语: 'ko',
        韩文: 'ko',
        日语: 'ja',
        日文: 'ja',
        ...JSON.parse(env.REMOTE_LANGUAGE_MAP || '{}'),
    };
    if (!tags ||
        Object.values(tags).some((id) => !Number.isSafeInteger(id) || id <= 0) ||
        Object.values(languages).some((v) => typeof v !== 'string' || !v.trim()))
        throw new Error('请检查标签或语言映射');
    const mediaHosts = (env.DRAMA_REPORT_MEDIA_HOSTS || '')
        .split(',')
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean);
    if (!mediaHosts.length)
        throw new Error('请配置允许外发的公开素材域名 DRAMA_REPORT_MEDIA_HOSTS');
    const rules = {
        mediaHosts,
        business,
        site,
        updatePath,
        tags,
        languages,
        language: env.REMOTE_LANGUAGE || 'zh',
        fallback: env.REMOTE_CATEGORY_FALLBACK?.trim() || '',
    };
    return { base, target, scope, token, rules };
}
//# sourceMappingURL=config.js.map