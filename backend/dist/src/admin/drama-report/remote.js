"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Remote = void 0;
exports.positive = positive;
exports.isTagId = isTagId;
const receiver_1 = require("./receiver");
const config_1 = require("./config");
function positive(value) {
    const n = Number(value);
    if (!Number.isSafeInteger(n) || n <= 0)
        throw new config_1.Pending('对方返回无效 ID 或集号');
    return n;
}
function isTagId(value) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
class Remote {
    config;
    constructor(config) {
        this.config = config;
    }
    async call(path, body, query = {}) {
        const url = new URL(this.config.base + path);
        for (const [key, v] of Object.entries(query))
            url.searchParams.set(key, String(v));
        const method = body ? 'POST' : 'GET';
        const token = this.config.token;
        const send = this.config.manual ? receiver_1.publicRequest : fetch;
        const response = await send(url, {
            method,
            redirect: 'error',
            signal: AbortSignal.timeout(20000),
            headers: {
                Authorization: process.env.REMOTE_TOKEN_STYLE === 'raw'
                    ? token.replace(/^Bearer /i, '')
                    : /^Bearer /i.test(token)
                        ? token
                        : 'Bearer ' + token,
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: body ? JSON.stringify(body) : undefined,
        }).catch(() => {
            throw new config_1.RemoteFailure(path + ' 请求超时或连接失败');
        });
        const unauthorized = [401, 403].includes(response.status);
        const data = await response.json().catch(() => {
            if (unauthorized)
                throw new config_1.StopBatch('对方鉴权失败，请检查管理员 Token');
            throw new config_1.RemoteFailure(path + ' 返回非 JSON，HTTP ' + response.status);
        });
        if (unauthorized ||
            [401, 403].includes(Number(data?.code)) ||
            (data?.code !== 0 &&
                /token|unauthorized|登录|鉴权/i.test(String(data?.message)))) {
            if (/expired|过期/i.test(String(data?.message)))
                throw new config_1.StopBatch('对方提示令牌已过期，请更换令牌后恢复发送');
            throw new config_1.StopBatch('对方鉴权失败，请检查管理员 Token');
        }
        if (!response.ok || data?.code !== 0)
            throw new config_1.RemoteFailure(path +
                ' 失败，HTTP ' +
                response.status +
                '，业务码 ' +
                (Number(data?.code) || '异常'));
        return data.data;
    }
    async list(path, params) {
        const rows = [];
        let expectedTotal;
        for (let page = 1;; page++) {
            const data = await this.call(path, undefined, {
                ...params,
                page,
                page_size: 200,
            });
            const total = Number(data?.total_num);
            if (!Array.isArray(data?.list) ||
                (typeof data.total_num !== 'number' &&
                    !(typeof data.total_num === 'string' && /^\d+$/.test(data.total_num))) ||
                !Number.isSafeInteger(total) ||
                total < 0 ||
                (data.page != null && Number(data.page) !== page))
                throw new config_1.RemoteFailure(path + ' 分页结构异常');
            expectedTotal ??= total;
            if (expectedTotal !== total)
                throw new config_1.RemoteFailure(path + ' 分页总数已变化，需重新查询');
            rows.push(...data.list);
            if (rows.length === total)
                return rows;
            if (!data.list.length || rows.length > total)
                throw new config_1.RemoteFailure(path + ' 分页数量异常');
        }
    }
    codes;
    async languages() {
        if (this.codes)
            return this.codes;
        const data = await this.call('/drama/all-list', { field: 'languages' });
        const list = Array.isArray(data) ? data : data?.languages || data?.list;
        if (!Array.isArray(list) || !list.length)
            throw new config_1.RemoteFailure('对方语言列表异常');
        const codes = new Set(list
            .map((v) => typeof v?.short_code === 'string' ? v.short_code.trim() : '')
            .filter((v) => /^[a-zA-Z0-9_-]{1,32}$/.test(v)));
        if (!codes.size)
            throw new config_1.RemoteFailure('未返回可识别的语言编码');
        this.codes = codes;
        return codes;
    }
    async tagCatalog() {
        const rows = await this.call('/drama-tag/all-list');
        if (!Array.isArray(rows))
            throw new config_1.RemoteFailure('对方标签列表异常');
        const catalog = new Map();
        for (const row of rows) {
            const name = typeof row?.name === 'string' ? row.name.trim() : '';
            if (!name || !isTagId(row.id) || catalog.has(row.id))
                throw new config_1.RemoteFailure('对方标签数据异常');
            catalog.set(row.id, name);
        }
        return catalog;
    }
    async findTag(name) {
        const rows = await this.list('/drama-tag/list', { name });
        const seen = new Set();
        let match;
        for (const row of rows) {
            if (typeof row?.name !== 'string' || !row.name.trim())
                throw new config_1.RemoteFailure('对方标签名称异常，无法确认是否存在');
            if (!isTagId(row.id))
                throw new config_1.Pending('查询标签「' + name + '」时返回无效 ID');
            if (seen.has(row.id))
                throw new config_1.RemoteFailure('标签分页重复返回同一 ID，需重新查询');
            seen.add(row.id);
            if (row.name.trim() !== name)
                continue;
            if (match)
                throw new config_1.Pending('标签「' + name + '」存在多个同名项，请核对');
            match = { id: row.id, status: row.status };
        }
        if (!match)
            return;
        if (match.status !== 1 && match.status !== '1')
            throw new config_1.Pending('标签「' + name + '」已禁用或状态不明，请核对');
        return match.id;
    }
    async createTag(name) {
        let failure = '';
        try {
            await this.call('/drama-tag/create', {
                name,
                translation_flag: '',
                sort: 0,
                status: 1,
            });
        }
        catch (error) {
            if (error instanceof config_1.StopBatch || !(error instanceof config_1.RemoteFailure))
                throw error;
            failure = error.message + '，';
        }
        try {
            const id = await this.findTag(name);
            if (id)
                return id;
        }
        catch (error) {
            if (error instanceof config_1.StopBatch || !(error instanceof config_1.RemoteFailure))
                throw error;
            failure += error.message + '，';
        }
        throw new config_1.Pending(failure + '标签「' + name + '」创建后未能确认 ID，请先核对远端记录');
    }
    async resolveTags(names, overrides, record) {
        const targets = new Map();
        const resolved = new Map();
        const byId = new Map();
        const remember = (name, id) => {
            if (id !== undefined) {
                if (byId.has(id) && byId.get(id) !== name)
                    throw new config_1.Pending('不同远端标签返回相同 ID ' + id + '，请核对');
                byId.set(id, name);
            }
            resolved.set(name, id);
        };
        let catalog;
        for (const local of new Set(names)) {
            let name = local;
            const mapped = Object.hasOwn(overrides, local)
                ? overrides[local]
                : undefined;
            if (mapped !== undefined) {
                catalog ??= await this.tagCatalog();
                const label = catalog.get(mapped);
                if (!label)
                    throw new config_1.Pending('标签 ID ' + mapped + ' 不在启用列表，请核对 REMOTE_TAG_MAP');
                name = label;
            }
            targets.set(local, name);
            if (!resolved.has(name))
                remember(name, await this.findTag(name));
            if (mapped !== undefined && resolved.get(name) !== mapped)
                throw new config_1.Pending('标签「' + local + '」与 REMOTE_TAG_MAP 不符');
        }
        const ids = new Set();
        for (const [local, name] of targets) {
            let id = resolved.get(name);
            if (id === undefined) {
                id = await this.createTag(name);
                remember(name, id);
            }
            ids.add(id);
            await record(local, id);
        }
        return ids;
    }
    async category(name) {
        if (!this.config.rules)
            throw new config_1.Pending('缺少上报规则');
        const { site, businessCategoryPrefix } = this.config.rules;
        const businessName = name.startsWith(businessCategoryPrefix)
            ? name
            : businessCategoryPrefix + name;
        if (name.length > 50 || businessName.length > 50)
            throw new config_1.Pending('分类名称超过 50 字');
        const ensure = async (source) => {
            const path = source ? '/drama-source-category' : '/drama-category';
            const fields = source
                ? { name, source_site: site }
                : { name: businessName };
            const lookup = async () => {
                const rows = (await this.list(path + '/list', fields)).filter((row) => row.name?.trim() === fields.name &&
                    (!source || row.source_site?.trim().toLowerCase() === site));
                if (rows.length > 1)
                    throw new config_1.Pending('分类存在多个精确匹配');
                return rows[0];
            };
            let row = await lookup();
            if (!row) {
                await this.call(path + '/create', source
                    ? fields
                    : { ...fields, translation_flag: businessName, sort: 0, status: 1 });
                row = await lookup();
            }
            if (!row)
                throw new config_1.RemoteFailure('创建后未查到分类');
            return positive(row.id);
        };
        const sourceId = await ensure(true), categoryId = await ensure(false);
        const path = '/drama-category/source-categories';
        const bindings = async () => {
            const rows = await this.call(path, undefined, {
                id: categoryId,
            });
            if (!Array.isArray(rows))
                throw new config_1.Pending('分类绑定结构未知，已停止覆盖');
            return rows.map((row) => positive(row.id));
        };
        const ids = new Set(await bindings());
        if (!ids.has(sourceId)) {
            ids.add(sourceId);
            await this.call(path, { id: categoryId, source_category_ids: [...ids] });
            const after = await bindings();
            if ([...ids].some((id) => !after.includes(id)))
                throw new config_1.Pending('分类绑定回查不一致');
        }
        return { sourceId, categoryId };
    }
}
exports.Remote = Remote;
//# sourceMappingURL=remote.js.map