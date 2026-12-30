"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeferredReport = void 0;
exports.sync = sync;
const config_1 = require("./config");
const remote_1 = require("./remote");
const source_1 = require("./source");
class DeferredReport extends Error {
}
exports.DeferredReport = DeferredReport;
const ids = (v) => {
    const items = Array.isArray(v)
        ? v
        : typeof v === 'string'
            ? v.split(',')
            : [v];
    return items
        .map((item) => Number(item && typeof item === 'object' && 'id' in item ? item.id : item))
        .filter((n) => n > 0);
};
const matches = (actual, expected) => Object.entries(expected).every(([k, v]) => typeof v === 'number'
    ? actual?.[k] != null && Number(actual[k]) === v
    : (actual?.[k] ?? '') === v);
const isDraft = (row) => row.status === 0 || row.status === '0';
const isPublished = (row) => row.status === 1 || row.status === '1';
function checkStatus(detail) {
    if (detail.status === 2 || detail.status === '2')
        throw new config_1.Pending('对方已下架，保留原状态，未自动重新上架');
    if (!isDraft(detail) && !isPublished(detail))
        throw new config_1.Pending('对方未返回有效的主剧上架状态，已停止写入');
}
function verifyCategory(detail, categoryId, sourceId) {
    const business = ids(detail.category_ids);
    if (!business.includes(categoryId))
        throw new config_1.CategoryGap('对方详情未确认业务分类 #' + categoryId + '，已停止写入');
    if (business.some((id) => id !== categoryId))
        throw new config_1.Pending('对方有额外业务分类，请人工核对，未自动移除');
    if (ids(detail.source_category_ids).includes(sourceId))
        return;
    if (business.length === 1 &&
        Array.isArray(detail.source_category_ids) &&
        detail.source_category_ids.length === 0)
        return;
    throw new config_1.CategoryGap('对方详情未确认采集分类 #' + sourceId + '，已停止写入');
}
async function locate(api, title, remark) {
    const rows = await api.list('/drama/list', { title });
    const found = [];
    for (const row of rows) {
        const id = (0, remote_1.positive)(row.id ?? row.drama_id);
        const candidate = row.remark == null
            ? await api.call('/drama/detail', undefined, { id })
            : row;
        if (candidate?.remark == null)
            throw new config_1.Pending('对方未返回导入标记，无法判重');
        if (candidate !== row &&
            (0, remote_1.positive)(candidate.id ?? candidate.drama_id) !== id)
            throw new config_1.Pending('列表与详情的剧集 ID 不一致，已停止写入');
        if (candidate.remark === remark)
            found.push(id);
    }
    if (found.length > 1)
        throw new config_1.Pending('多个远端短剧使用相同导入标记');
    return found[0];
}
async function verifiedDetail(api, id, drama, locatedTitle) {
    const detail = await api.call('/drama/detail', undefined, { id });
    if (!detail || (0, remote_1.positive)(detail.id ?? detail.drama_id) !== id)
        throw new config_1.Pending('远端详情 ID 不符，已停止写入');
    if (Number(detail.source_type) !== 1)
        throw new config_1.Pending('远端资源模式不是通用视频，已停止写入');
    if (detail.remark != null && detail.remark !== drama.remark)
        throw new config_1.Pending('远端详情的导入标记不符，已停止写入');
    const translation = drama.translations[0];
    if (locatedTitle !== undefined || detail.remark == null) {
        const title = locatedTitle ?? translation.title;
        if (!Array.isArray(detail.translations) ||
            !detail.translations.some((t) => t.language === translation.language &&
                t.title === title &&
                Number(t.is_displayed) === 1 &&
                t.cover_url === translation.cover_url))
            throw new config_1.Pending('同标记短剧标题、展示语言或封面不符，请核对');
        if (locatedTitle === undefined &&
            (await locate(api, title, drama.remark)) !== id)
            throw new config_1.Pending('列表导入标记与已记录的远端 ID 不一致，已停止写入');
    }
    return detail;
}
function fullAccess(detail, last) {
    const trial = detail.trial_enabled;
    return (positiveInteger(detail.trailer_episode_num) >= last &&
        (detail.is_vip_only === 0 || detail.is_vip_only === '0') &&
        (trial === 0 || trial === '0' || trial === 1 || trial === '1') &&
        positiveInteger(detail.price_per_episode) > 0);
}
function positiveInteger(value) {
    if (typeof value !== 'number' &&
        !(typeof value === 'string' && /^\d+$/.test(value)))
        return 0;
    const n = Number(value);
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
function detailTags(detail) {
    const tags = detail.tag_ids;
    if (!Array.isArray(tags) || !tags.every(remote_1.isTagId))
        throw new config_1.Pending('对方详情未返回有效的标签 ID 数组，已停止写入');
    return new Set(tags);
}
function sameTags(actual, expected) {
    return (actual.size === expected.size && [...actual].every((id) => expected.has(id)));
}
function sameDrama(detail, drama) {
    const { translations, orientation, completion_status, source_type, content_type, } = drama;
    return (fullAccess(detail, drama.trailer_episode_num) &&
        matches(detail, {
            orientation,
            completion_status,
            source_type,
            content_type,
        }) &&
        Array.isArray(detail.translations) &&
        detail.translations.some((t) => matches(t, translations[0])));
}
function readEpisode(row, no, id, readOnlyWithoutSubs = false) {
    if (!row ||
        (row.drama_id != null && Number(row.drama_id) !== id) ||
        (row.episode_no != null && Number(row.episode_no) !== no) ||
        !row.common_video?.source_url ||
        (row.source_type != null && Number(row.source_type) !== 1) ||
        (row.language_videos != null &&
            (!Array.isArray(row.language_videos) || row.language_videos.length > 0)))
        throw new config_1.Pending('第 ' + no + ' 集详情不完整，不能安全覆盖');
    if (row.subtitles == null && readOnlyWithoutSubs)
        return [];
    if (!Array.isArray(row.subtitles))
        throw new config_1.Pending('第 ' + no + ' 集未返回完整字幕列表，已阻止覆盖');
    const seen = new Set();
    const subs = row.subtitles.map((sub) => {
        const { language, subtitle_url, subtitle_name, format, subtitle_position, status, } = sub;
        if (!language ||
            seen.has(language) ||
            !(0, source_1.http)(subtitle_url) ||
            !format ||
            ![1, 2, 3].includes(Number(subtitle_position)) ||
            status == null ||
            ![0, 1].includes(Number(status)))
            throw new config_1.Pending('第 ' + no + ' 集远端字幕不完整或重复');
        seen.add(language);
        return {
            language,
            subtitle_url,
            subtitle_name: subtitle_name || '',
            format,
            subtitle_position: Number(subtitle_position),
            status: Number(status),
        };
    });
    return subs;
}
async function syncEpisodes(api, id, episodes, cp, usedFallback) {
    const list = async () => {
        const rows = await api.list('/drama-episode/list', { drama_id: id });
        const map = new Map();
        for (const row of rows) {
            const no = (0, remote_1.positive)(row.episode_no);
            if (map.has(no) || row.language)
                throw new config_1.Pending('远端存在多语言视频或重复集号');
            map.set(no, row);
        }
        return map;
    };
    const existing = await list();
    if ([...existing.keys()].some((no) => no > episodes.length))
        throw new config_1.Pending('对方有超出本地末集号的分集，请先核对集数和免费范围');
    const expected = new Map();
    const detail = (row) => api.call('/drama-episode/detail', undefined, { id: (0, remote_1.positive)(row.id) });
    let written = 0;
    for (const e of episodes) {
        const no = e.episode_no;
        try {
            const row = existing.get(no);
            const old = row ? await detail(row) : null;
            const unchangedVideo = !!old &&
                [1, 2].includes(Number(row?.status)) &&
                matches(old.common_video, e.common_video);
            const previous = row
                ? readEpisode(old, no, id, unchangedVideo && !e.subtitles.length)
                : [];
            if (usedFallback &&
                e.subtitles.some((sub) => previous.some((oldSub) => oldSub.language === sub.language &&
                    oldSub.subtitle_url !== sub.subtitle_url)))
                throw new config_1.Pending('第 ' + no + ' 集已有其他字幕使用默认语言，未自动覆盖，请核对');
            const subtitles = [
                ...e.subtitles,
                ...previous.filter((s) => !e.subtitles.some((t) => t.language === s.language)),
            ];
            if (unchangedVideo &&
                subtitles.every((s) => previous.some((t) => matches(t, s))))
                continue;
            const body = {
                ...e,
                drama_id: id,
                subtitles,
                status: Number(row?.status) === 2 ? 2 : 1,
            };
            await api.call('/drama-episode/create', body);
            await cp.log('sent', '已提交，等待回查', no, (0, config_1.digest)(body));
            written++;
            expected.set(no, subtitles);
        }
        catch (error) {
            await cp.log('error', '该集处理未完成', no);
            throw error;
        }
    }
    const current = written ? await list() : existing;
    for (const e of episodes) {
        const no = e.episode_no, row = current.get(no);
        if (!row ||
            ![1, 2].includes(Number(row.status)) ||
            row.source_url !== e.common_video.source_url)
            throw new config_1.RemoteFailure('第 ' + no + ' 集视频回查失败');
        const wanted = expected.get(no);
        if (!wanted)
            continue;
        const actual = await detail(row);
        const subs = readEpisode(actual, no, id, !wanted.length);
        if (!matches(actual.common_video, e.common_video) ||
            !wanted.every((s) => subs.some((t) => matches(t, s))))
            throw new config_1.RemoteFailure('第 ' + no + ' 集视频或字幕回查失败');
        await cp.log('verified', wanted.length ? '视频、字幕已核验' : '视频已核验，无需字幕', no, (0, config_1.digest)(e));
    }
    if (current.size !== episodes.length)
        throw new config_1.Pending('对方存在额外分集，未自动删除');
    const summary = await api.call('/drama/episode-subtitle-list', undefined, {
        drama_id: id,
    });
    if (!summary || (summary.drama_id != null && Number(summary.drama_id) !== id))
        throw new config_1.RemoteFailure('分集汇总未返回或剧集 ID 不符');
    const missing = summary.missing_episode_nos;
    if (missing === null) {
        if (!Array.isArray(summary.list))
            throw new config_1.RemoteFailure('未返回分集汇总列表');
        const numbers = new Set(summary.list.map((item) => Number(item?.episode_no)));
        if (Number(summary.drama_id) !== id ||
            summary.list.length !== episodes.length ||
            episodes.some((e) => !numbers.has(e.episode_no)))
            throw new config_1.RemoteFailure('分集汇总未覆盖全部集号');
    }
    else if (!Array.isArray(missing) || missing.length)
        throw new config_1.RemoteFailure('缺集检查未通过');
    if (Array.isArray(summary.list)) {
        for (const item of summary.list) {
            const no = Number(item?.episode_no);
            const episode = episodes[no - 1];
            if (!episode)
                continue;
            const video = item.episode_status?.configured;
            const subtitle = item.subtitle_status?.configured;
            if (video === false || video === 0)
                throw new config_1.RemoteFailure('第 ' + no + ' 集视频未配置');
            if (episode.subtitles.length && (subtitle === false || subtitle === 0))
                throw new config_1.RemoteFailure('第 ' + no + ' 集字幕未配置');
        }
    }
    return written;
}
function supportedCode(wanted, options) {
    if (options.has(wanted))
        return wanted;
    const normalize = (code) => code.trim().toLowerCase().replace(/_/g, '-');
    const key = normalize(wanted);
    const candidates = [key];
    if (['ja', 'ja-jp', 'jp', 'jpn'].includes(key))
        candidates.push('ja', 'ja-jp', 'jp', 'jpn');
    if (key === 'zh')
        candidates.push('zh-hans', 'zh-cn', 'zh-hans-cn');
    for (const candidate of candidates) {
        const found = [...options].find((code) => normalize(code) === candidate);
        if (found)
            return found;
    }
}
function prepareLanguage(p, fallback, options) {
    const translation = p.drama.translations[0];
    const wanted = translation.language;
    const matched = supportedCode(wanted, options);
    const language = matched ??
        (/^(ja([-_]jp)?|jp|jpn)$/i.test(wanted)
            ? supportedCode(fallback, options)
            : undefined);
    if (!language) {
        const codes = [...options].slice(0, 8).join('、');
        throw new config_1.Pending('对方不支持语言 ' + wanted + '，请检查上报语言设置。可用编码有 ' + codes);
    }
    if (wanted === language)
        return { prepared: p, note: '', usedFallback: false };
    const filtered = !matched && !!p.languageTag;
    const note = (filtered ? '已过滤日语标签，' : '') +
        '剧名、简介和字幕的语言标记从 ' +
        wanted +
        ' 改为 ' +
        language;
    return {
        prepared: {
            ...p,
            tags: filtered ? p.tags.filter((name) => name !== p.languageTag) : p.tags,
            drama: { ...p.drama, translations: [{ ...translation, language }] },
            episodes: p.episodes.map((e) => ({
                ...e,
                subtitles: e.subtitles.map((sub) => sub.language === wanted ? { ...sub, language } : sub),
            })),
        },
        note,
        usedFallback: !matched,
    };
}
async function publish(api, id, drama) {
    let failure = '';
    try {
        await api.call('/drama/status', { id, status: 1 });
    }
    catch (error) {
        if (error instanceof config_1.StopBatch || !(error instanceof config_1.RemoteFailure))
            throw error;
        failure = error.message + '，';
    }
    let detail;
    try {
        detail = await verifiedDetail(api, id, drama);
    }
    catch (error) {
        if (error instanceof config_1.StopBatch)
            throw error;
        throw new config_1.Pending(failure + '上架结果未确认，请核对对方主剧状态后重试');
    }
    checkStatus(detail);
    if (!isPublished(detail))
        throw new config_1.Pending(failure + '对方仍显示草稿，请核对上架权限和主剧状态');
    return detail;
}
async function sync(api, input, r, cp) {
    const { prepared: p, note, usedFallback, } = prepareLanguage(input, r.language, await api.languages());
    if (note)
        await cp.log('language', note);
    const { episodes, category } = p;
    const translation = p.drama.translations[0];
    if (!(await cp.admit()))
        throw new DeferredReport();
    const { sourceId, categoryId } = await api.category(category);
    await cp.save({ source_category_id: sourceId, category_id: categoryId });
    const expectedTags = await api.resolveTags(p.tags, r.tags, (name, id) => cp.log('tags', '标签「' + name + '」对应远端 ID ' + id));
    const drama = { ...p.drama, tag_ids: [...expectedTags].join(',') };
    const body = { ...drama, category_ids: String(categoryId) };
    let id = cp.drama_id ? (0, remote_1.positive)(cp.drama_id) : null;
    let detail;
    if (!id) {
        const title = cp.lookup_title || translation.title;
        id = await locate(api, title, drama.remark);
        if (!id && !cp.lookup_title) {
            await cp.save({ lookup_title: title });
            await api.call('/drama/create', {
                ...body,
                status: 0,
                sort: 0,
                online_at: '',
                offline_at: '',
            });
            id = await locate(api, title, drama.remark);
        }
        if (!id)
            throw new config_1.Pending('建档结果未知，需确认远端记录后恢复，未重复创建');
        detail = await verifiedDetail(api, id, drama, title);
        await cp.save({ drama_id: id });
        await cp.log('draft', '已定位远端短剧 ' + id);
    }
    else {
        detail = await verifiedDetail(api, id, drama);
    }
    checkStatus(detail);
    const wasPublished = isPublished(detail);
    const actualTags = detailTags(detail);
    let tagsMatch = sameTags(actualTags, expectedTags);
    const changed = !tagsMatch ||
        !sameDrama(detail, drama) ||
        !ids(detail.category_ids).includes(categoryId);
    if (changed && r.updatePath) {
        if (detail.translations?.length !== 1 ||
            detail.translations[0].language !== translation.language ||
            ids(detail.category_ids).length > 1 ||
            [...actualTags].some((t) => !expectedTags.has(t)))
            throw new config_1.Pending('对方有额外语言、分类或标签，需要人工核对');
        await api.call(r.updatePath, {
            ...body,
            trailer_episode_num: Math.max(body.trailer_episode_num, positiveInteger(detail.trailer_episode_num)),
            id,
            status: detail.status,
            sort: detail.sort,
            online_at: detail.online_at,
            offline_at: detail.offline_at,
        });
        detail = await verifiedDetail(api, id, drama);
        checkStatus(detail);
        tagsMatch = sameTags(detailTags(detail), expectedTags);
    }
    if (cp.drama_id &&
        ids(detail.category_ids).length &&
        !ids(detail.category_ids).includes(categoryId))
        throw new config_1.Pending('主剧分类变更未生效，请确认对方分类更新能力');
    verifyCategory(detail, categoryId, sourceId);
    if (!fullAccess(detail, drama.trailer_episode_num))
        throw new config_1.Pending('免费设置未通过核验，请检查免费集数、VIP、试看和单集价格，未写入分集');
    if (!tagsMatch)
        throw new config_1.Pending('主剧标签与本地不一致，请核对远端标签或更新接口，未写入分集');
    if (!sameDrama(detail, drama))
        throw new config_1.Pending('主剧资料不一致，请确认对方更新接口或手动修正，未写入分集');
    const written = await syncEpisodes(api, id, episodes, cp, usedFallback);
    detail = await verifiedDetail(api, id, drama);
    checkStatus(detail);
    verifyCategory(detail, categoryId, sourceId);
    if (!sameTags(detailTags(detail), expectedTags))
        throw new config_1.Pending('分集写入后主剧标签不一致，请核对远端标签');
    if (!fullAccess(detail, drama.trailer_episode_num))
        throw new config_1.Pending('分集写入后免费设置回查不一致，请核对免费集数、VIP 和试看开关');
    if (!sameDrama(detail, drama))
        throw new config_1.Pending('分集写入后主剧资料不一致，请核对远端详情');
    if (isDraft(detail)) {
        if (wasPublished)
            throw new config_1.Pending('上报期间对方已改回草稿，未自动重新上架');
        await cp.log('publishing', '全集上传完成，正在上架');
        await cp.beforePublish();
        detail = await publish(api, id, drama);
        await cp.log('published', '已确认远端短剧 #' + id + ' 上架');
        verifyCategory(detail, categoryId, sourceId);
        if (!sameDrama(detail, drama) ||
            !sameTags(detailTags(detail), expectedTags))
            throw new config_1.Pending('对方已上架，但免费设置、主剧资料或标签发生变化，请及时检查');
    }
    return ('已上架，已核验 ' +
        episodes.length +
        ' 集的免费设置，本地带字幕 ' +
        episodes.filter((e) => e.subtitles.length).length +
        ' 集，本次写入 ' +
        written +
        ' 集' +
        (!ids(detail.source_category_ids).includes(sourceId)
            ? '，业务分类已核对，未直接关联采集分类'
            : '') +
        (Number(detail.trial_enabled) === 1
            ? '，对方试看开启，免费范围覆盖全集'
            : '') +
        (p.defaultedType ? '，分类「' + category + '」未映射，已按短剧上报' : '') +
        (expectedTags.size ? '，已核验 ' + expectedTags.size + ' 个标签' : '') +
        (note ? '，' + note : ''));
}
//# sourceMappingURL=sync.js.map