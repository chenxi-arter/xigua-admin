"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.planLimits = exports.automaticPlan = exports.digest = exports.CategoryGap = exports.StopBatch = exports.RemoteFailure = exports.Pending = void 0;
exports.validPlan = validPlan;
exports.reportMediaHosts = reportMediaHosts;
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
exports.automaticPlan = { dailyLimit: 300, intervalSeconds: 60 };
exports.planLimits = {
    maxDaily: 10000,
    minInterval: 10,
    maxInterval: 86400,
};
function validPlan(daily, interval) {
    return (Number.isInteger(daily) &&
        daily >= 1 &&
        daily <= exports.planLimits.maxDaily &&
        Number.isInteger(interval) &&
        interval >= exports.planLimits.minInterval &&
        interval <= exports.planLimits.maxInterval);
}
function reportMediaHosts() {
    const configured = process.env.DRAMA_REPORT_MEDIA_HOSTS?.trim();
    if (configured)
        return [
            ...new Set(configured
                .toLowerCase()
                .split(/[,，\s]+/)
                .filter(Boolean)),
        ];
    const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
    if (!publicBase)
        return [];
    try {
        const url = new URL(publicBase);
        if (['https:', 'http:'].includes(url.protocol) &&
            !url.username &&
            !url.password)
            return [url.host];
    }
    catch {
    }
    return [];
}
function destination() {
    const base = (process.env.REMOTE_API_BASE || '').trim().replace(/\/+$/, '');
    return {
        base,
        target: (0, exports.digest)(base),
        scope: process.env.DRAMA_REPORT_SCOPE?.trim() || 'all',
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
        throw new Error('请检查原有上报范围配置');
    const updatePath = env.REMOTE_DRAMA_UPDATE_PATH || '';
    if (updatePath &&
        (!/^\/drama\/[\w-]+$/.test(updatePath) ||
            /^\/drama\/(create|status)$/i.test(updatePath)))
        throw new Error('主剧更新路径无效');
    const extraTypes = JSON.parse(env.REMOTE_CONTENT_TYPE_MAP?.trim() || '{}');
    if (!extraTypes ||
        typeof extraTypes !== 'object' ||
        Array.isArray(extraTypes))
        throw new Error('REMOTE_CONTENT_TYPE_MAP 必须是分类名称到类型编号的 JSON 对象');
    const contentTypes = {
        短剧: 1,
        微短剧: 1,
        漫剧: 2,
        电视剧: 3,
        长剧: 3,
        电影: 4,
    };
    for (const [key, value] of Object.entries(extraTypes)) {
        if (!key.trim() ||
            typeof value !== 'number' ||
            ![1, 2, 3, 4].includes(value))
            throw new Error('请检查 REMOTE_CONTENT_TYPE_MAP，类型编号应为 1 至 4 的整数');
        if (Object.hasOwn(contentTypes, key.trim()) &&
            contentTypes[key.trim()] !== value)
            throw new Error('REMOTE_CONTENT_TYPE_MAP 不能覆盖已有分类的类型编号');
        Object.defineProperty(contentTypes, key.trim(), {
            value,
            enumerable: true,
        });
    }
    const business = {
        source_type: 1,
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
        typeof tags !== 'object' ||
        Array.isArray(tags) ||
        Object.keys(tags).some((name) => !name.trim() || name.trim() !== name) ||
        Object.values(tags).some((id) => !Number.isSafeInteger(id) || id <= 0) ||
        Object.values(languages).some((v) => typeof v !== 'string' || !v.trim()))
        throw new Error('请检查标签或语言映射');
    const mediaHosts = reportMediaHosts();
    if (!mediaHosts.length)
        throw new Error('请检查公开素材域名配置');
    const rules = {
        mediaHosts,
        contentTypes,
        business,
        site: 'xiguashort',
        businessCategoryPrefix: 'xg.',
        updatePath,
        tags,
        languages,
        language: env.REMOTE_LANGUAGE || 'zh',
        fallback: env.REMOTE_CATEGORY_FALLBACK?.trim() || '',
    };
    return { base, target, scope, token, rules, manual: current.manual };
}
//# sourceMappingURL=config.js.map