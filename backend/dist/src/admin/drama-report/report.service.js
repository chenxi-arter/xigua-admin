"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var DramaReportService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DramaReportService = void 0;
const query_1 = require("./query");
const automatic_1 = require("./automatic");
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const node_crypto_1 = require("node:crypto");
const typeorm_1 = require("typeorm");
const config_1 = require("./config");
const redis_module_1 = require("../../core/redis/redis.module");
const scan_cache_1 = require("./scan-cache");
const scan_1 = require("./scan");
const report_log_1 = require("./report-log");
const source_1 = require("./source");
const remote_1 = require("./remote");
const sync_1 = require("./sync");
const settings_1 = require("./settings");
let DramaReportService = DramaReportService_1 = class DramaReportService {
    db;
    redis;
    constructor(db, redis) {
        this.db = db;
        this.redis = redis;
    }
    logger = new common_1.Logger(DramaReportService_1.name);
    active = new Set();
    getSettings() {
        return (0, settings_1.publicSettings)(this.db);
    }
    saveSettings(input, adminId) {
        return (0, settings_1.changeSettings)(this.db, input, adminId);
    }
    async testSettings() {
        try {
            const remote = new remote_1.Remote((0, settings_1.credentials)(await (0, settings_1.settings)(this.db)));
            const languages = await remote.languages();
            const tags = await remote.tagCatalog();
            return {
                languages: languages.size,
                languageCodes: [...languages],
                tags: tags.size,
            };
        }
        catch (e) {
            throw new common_1.BadRequestException(e instanceof config_1.RemoteFailure
                ? e.message
                : '请检查地址、令牌和服务器密钥配置');
        }
    }
    async run(name, fn) {
        if (process.env.APP_PROCESS_ROLE !== 'admin' || this.active.has(name))
            return;
        this.active.add(name);
        const db = this.db.createQueryRunner();
        let lock = '';
        try {
            const s = await (0, settings_1.settings)(db);
            if (!s.enabled)
                return;
            const key = name + ':' + (0, config_1.digest)(this.db.options.database).slice(0, 48);
            if (!Number((await (0, query_1.query)(db, 'SELECT GET_LOCK(?,0) acquired', [key]))[0].acquired))
                return;
            lock = key;
            await fn(db, (0, config_1.configuration)((0, settings_1.credentials)(s)), s);
        }
        catch (e) {
            if (e?.code === 'ER_NO_SUCH_TABLE' && !lock)
                return;
            this.logger.error('剧集上报 ' +
                name +
                ' 异常，请检查配置、迁移和数据库连接 ' +
                (e?.code || ''));
        }
        finally {
            this.active.delete(name);
            try {
                if (lock)
                    await db.query('SELECT RELEASE_LOCK(?)', [lock]);
            }
            finally {
                await db.release();
            }
        }
    }
    scan() {
        return this.run('drama-scan', (db, c) => (0, scan_1.scanChanges)(db, c, new scan_cache_1.ScanCache(this.redis, c)));
    }
    automatic() {
        return (0, automatic_1.automaticStatus)(this.db);
    }
    changePlan(input, adminId) {
        return (0, automatic_1.savePlan)(this.db, input, adminId);
    }
    async upload(id, revision) {
        if (!Number.isSafeInteger(id) || id < 1)
            throw new common_1.BadRequestException('系列 ID 无效');
        const db = this.db.createQueryRunner();
        try {
            await db.startTransaction();
            await db.query('SELECT id FROM drama_report_settings WHERE id=1 FOR UPDATE');
            const s = await (0, settings_1.settings)(db);
            if (!s.enabled)
                throw new common_1.BadRequestException('请先在接收方设置中保存接收方地址和令牌');
            if (s.revision !== revision)
                throw new common_1.ConflictException('接收方设置已更改，请刷新后重试');
            if (s.scope !== 'all' && +s.scope !== id)
                throw new common_1.BadRequestException('此剧不在当前上报范围内');
            try {
                (0, config_1.configuration)((0, settings_1.credentials)(s));
            }
            catch {
                throw new common_1.BadRequestException('请检查接收方、令牌、素材域名及映射配置');
            }
            const [active] = await (0, query_1.query)(db, "SELECT series_id FROM drama_report WHERE target=? AND state IN ('requested','uploading','auto_uploading') LIMIT 1", [s.target]);
            if (active) {
                if (Number(active.series_id) !== id)
                    throw new common_1.ConflictException('系列 #' + active.series_id + ' 正在上传，请在完成后再上传下一部');
                await db.commitTransaction();
                return { accepted: true };
            }
            const [series] = await (0, query_1.query)(db, 'SELECT id FROM series WHERE id=? AND is_completed=1 AND is_active=1 AND deleted_at IS NULL', [id]);
            if (!series)
                throw new common_1.BadRequestException('只能上传已完结、已启用且未删除的剧集');
            await db.query(`INSERT INTO drama_report(target,series_id,import_key,fingerprint,state,message)
        VALUES (?,?,?,?,'requested','等待上传')
        ON DUPLICATE KEY UPDATE state='requested',message='等待上传',next_try=NOW(),failures=0`, [s.target, id, (0, node_crypto_1.randomUUID)(), (0, config_1.digest)(null)]);
            await db.commitTransaction();
            return { accepted: true };
        }
        catch (e) {
            if (db.isTransactionActive)
                await db.rollbackTransaction();
            throw e;
        }
        finally {
            await db.release();
        }
    }
    send() {
        return this.run('drama-send', async (db, c, s) => {
            const [active] = await (0, query_1.query)(db, "SELECT * FROM drama_report WHERE target=? AND state IN ('requested','uploading','auto_uploading') LIMIT 1", [s.target]);
            if (active?.state === 'auto_uploading') {
                await db.query(`UPDATE drama_report SET state='queued',message='自动上传中断，等待恢复'
          WHERE target=? AND series_id=? AND state='auto_uploading'`, [s.target, active.series_id]);
            }
            let job = active?.state === 'auto_uploading' ? undefined : active;
            if (!job) {
                if (s.paused)
                    return;
                const quota = await (0, settings_1.usage)(db, s);
                if (quota.waitSeconds > 0)
                    return;
                const id = await (0, automatic_1.claimAutomatic)(db, s, quota.used >= s.dailyLimit);
                if (!id)
                    return;
                [job] = await (0, query_1.query)(db, "SELECT * FROM drama_report WHERE target=? AND series_id=? AND state='auto_uploading'", [s.target, id]);
                if (!job)
                    return;
            }
            if (c.scope !== 'all' && +c.scope !== Number(job.series_id)) {
                await db.query("UPDATE drama_report SET state='pending',message='已超出当前上报范围' WHERE target=? AND series_id=?", [s.target, job.series_id]);
                return;
            }
            await this.process(db, c, new remote_1.Remote(c), job, (0, node_crypto_1.randomUUID)(), s);
        });
    }
    async process(db, c, remote, job, batch, policy) {
        const key = [c.target, job.series_id];
        const save = async (patch) => {
            await db.query('UPDATE drama_report SET ? WHERE target=? AND series_id=?', [patch, ...key]);
        };
        const journal = new report_log_1.ReportLog(db, c.target, Number(job.series_id), batch);
        const log = journal.write;
        const automatic = job.state === 'auto_uploading';
        await save({
            state: automatic ? 'auto_uploading' : 'uploading',
            message: '正在检查剧集和接收方',
        });
        await log('running', automatic
            ? '自动上报'
            : job.state === 'uploading'
                ? '中断后继续'
                : '手动上传');
        let signature = '';
        let checkedAt = '';
        let state = 'success', message = '', stop = false;
        try {
            const [clock] = await (0, query_1.query)(db, "SELECT DATE_FORMAT(NOW(),'%Y%m%d%H%i%s') AS checked_at");
            checkedAt = clock.checked_at;
            const [s] = await (0, source_1.loadSeries)(db, [Number(job.series_id)]);
            if (!s) {
                await save({ fingerprint: (0, config_1.digest)(null) });
                throw new config_1.Pending('本地未完结、已停用或已删除，未发送');
            }
            signature = (0, config_1.digest)([s, c.rules]);
            await save({ fingerprint: signature });
            const prepared = (0, source_1.prepare)(s, job.import_key, c.rules);
            await save({ episode_count: prepared.episodes.length });
            message = await (0, sync_1.sync)(remote, prepared, c.rules, {
                drama_id: job.drama_id ? Number(job.drama_id) : null,
                lookup_title: job.lookup_title,
                admit: () => (0, settings_1.reserve)(db, policy, Number(job.series_id), automatic),
                beforePublish: async () => {
                    const [latest] = await (0, source_1.loadSeries)(db, [Number(job.series_id)]);
                    if (!latest)
                        throw new config_1.Pending('本地已停用、删除或未完结，未上架');
                    if ((0, config_1.digest)([latest, c.rules]) !== signature)
                        throw new config_1.Pending('上传期间本地资料或已发布分集有变，未上架，请重新上报');
                },
                save,
                log: async (event, note, episode, fingerprint) => {
                    await log(event, note, episode, fingerprint);
                    if (event === 'draft' ||
                        event === 'publishing' ||
                        ((event === 'sent' || event === 'verified') &&
                            episode &&
                            (episode === 1 ||
                                episode % 5 === 0 ||
                                episode === prepared.episodes.length))) {
                        await save({
                            message: event === 'draft' || event === 'publishing'
                                ? note
                                : (event === 'sent' ? '已提交至第 ' : '已核验至第 ') +
                                    episode +
                                    ' 集，共 ' +
                                    prepared.episodes.length +
                                    ' 集',
                        });
                    }
                },
            });
        }
        catch (error) {
            if (error instanceof sync_1.DeferredReport) {
                await save({
                    state: automatic ? 'queued' : 'pending',
                    message: automatic ? '等待自动上报' : '配置已变更，请重新上报',
                });
                return;
            }
            state = error instanceof config_1.Pending ? 'pending' : 'failed';
            message =
                error instanceof config_1.Pending || error instanceof config_1.RemoteFailure
                    ? error.message
                    : '本地读取或接口数据异常';
            stop = error instanceof config_1.StopBatch || error instanceof config_1.CategoryGap;
            if (stop)
                await db.query('INSERT INTO drama_report_scan(target,blocked) VALUES(?,?) ON DUPLICATE KEY UPDATE blocked=?', [c.target, message, message]);
        }
        finally {
            await journal.flush();
        }
        const failures = state === 'failed' ? Number(job.failures) + 1 : 0;
        if (failures >= 6) {
            state = 'pending';
            message += '，已达到重试上限';
        }
        if (automatic && state === 'failed')
            state = 'auto_retry';
        await log(state, message);
        await db.query(`UPDATE drama_report SET state=?,message=?,failures=?,next_try=DATE_ADD(NOW(),INTERVAL ? SECOND)
      WHERE target=? AND series_id=?`, [state, message, failures, Math.min(3600, 30 * 2 ** failures), ...key]);
        if (state === 'success') {
            await new scan_cache_1.ScanCache(this.redis, c).remember([
                {
                    id: Number(job.series_id),
                    import_key: job.import_key,
                    fingerprint: signature,
                },
            ], checkedAt);
        }
    }
    async manualList(s, page, state, seriesId, keyword) {
        const args = [s.target];
        let from = `FROM series s LEFT JOIN drama_report r ON r.series_id=s.id AND r.target=?
      WHERE s.is_completed=1 AND s.is_active=1 AND s.deleted_at IS NULL`;
        if (s.scope !== 'all') {
            from += ' AND s.id=?';
            args.push(Number(s.scope));
        }
        if (seriesId) {
            from += ' AND s.id=?';
            args.push(seriesId);
        }
        else if (keyword) {
            from += ' AND LOCATE(?,s.title)>0';
            args.push(keyword);
        }
        const status = "COALESCE(r.state,'unreported')";
        const groups = await this.db.query('SELECT ' +
            status +
            ' AS state, COUNT(*) n ' +
            from +
            ' GROUP BY ' +
            status, args);
        const counts = Object.fromEntries(groups.map((g) => [g.state, Number(g.n)]));
        const total = groups.reduce((sum, g) => (!state || state === g.state ? sum + Number(g.n) : sum), 0);
        if (state) {
            from += ' AND ' + status + '=?';
            args.push(state);
        }
        const rows = await this.db.query(`SELECT s.id series_id,s.title,r.drama_id,COALESCE(NULLIF(r.episode_count,0),s.total_episodes,0) episode_count,
       ${status} AS state,r.message,r.failures,r.next_try,r.updated_at ${from}
       ORDER BY (r.state IN ('requested','uploading','auto_uploading')) DESC,r.updated_at DESC,s.id DESC
       LIMIT 20 OFFSET ?`, [...args, (page - 1) * 20]);
        for (const row of rows)
            row.episode_count = Number(row.episode_count);
        return { counts, total, rows };
    }
    async status(pageNo, state, seriesId, keyword) {
        const { scope } = (0, config_1.destination)();
        let warning = '';
        const result = {
            enabled: false,
            scope,
            warning,
            scan: null,
            counts: {},
            rows: [],
            total: 0,
        };
        try {
            const s = await (0, settings_1.settings)(this.db);
            const { target } = s;
            result.enabled = s.enabled;
            result.scope = s.scope;
            if (s.enabled)
                try {
                    (0, config_1.configuration)((0, settings_1.credentials)(s));
                }
                catch (error) {
                    warning =
                        error instanceof SyntaxError
                            ? '映射 JSON 无效'
                            : error instanceof TypeError
                                ? '请检查目标地址'
                                : error instanceof Error
                                    ? error.message
                                    : '请检查上报配置';
                }
            if (keyword !== undefined)
                return {
                    ...result,
                    revision: s.revision,
                    warning,
                    ...(await this.manualList(s, pageNo, state, seriesId, keyword)),
                };
            const quota = await (0, settings_1.usage)(this.db, s);
            const [scan] = await this.db.query(`SELECT last_id,completed_at,next_scan,blocked,JSON_UNQUOTE(JSON_EXTRACT(cursor_json,'$.stage')) AS stage FROM drama_report_scan WHERE target=?`, [target]);
            const groups = await this.db.query('SELECT state,COUNT(*) n FROM drama_report WHERE target=? GROUP BY state', [target]);
            const counts = Object.fromEntries(groups.map((g) => [g.state, +g.n]));
            const args = [target];
            let where = 'r.target=?';
            if (state) {
                where += ' AND r.state=?';
                args.push(state);
            }
            if (seriesId) {
                where += ' AND r.series_id=?';
                args.push(seriesId);
            }
            const [total] = seriesId
                ? await this.db.query('SELECT COUNT(*) n FROM drama_report r WHERE ' + where, args)
                : [
                    {
                        n: state
                            ? (counts[state] ?? 0)
                            : Object.values(counts).reduce((n, k) => n + k, 0),
                    },
                ];
            const rows = await this.db.query(`SELECT r.series_id,s.title,r.state,r.drama_id,r.episode_count,r.message,r.failures,r.next_try,r.updated_at
        FROM drama_report r LEFT JOIN series s ON r.series_id=s.id WHERE ${where}
        ORDER BY r.updated_at DESC,r.series_id DESC LIMIT 20 OFFSET ?`, [...args, (pageNo - 1) * 20]);
            return {
                ...result,
                revision: s.revision,
                warning,
                quota,
                counts,
                scan: scan || null,
                total: +total.n,
                rows,
            };
        }
        catch (cause) {
            const error = cause;
            if (error.code === 'ER_BAD_FIELD_ERROR' &&
                error.sqlMessage?.includes('cursor_json'))
                return {
                    ...result,
                    warning: '上报进度表缺少 cursor_json，请 DBA 对照 21_drama_reports.sql 核查表结构',
                };
            if (error.code === 'ER_NO_SUCH_TABLE')
                return {
                    ...result,
                    warning: '请依次执行 21_drama_reports.sql 和 22_drama_report_settings.sql',
                };
            throw error;
        }
    }
    async history(id) {
        return this.db.query(`SELECT id,batch_id,state,episode_no,message,created_at FROM drama_report_log
      WHERE target=? AND series_id=? ORDER BY id DESC LIMIT 200`, [(await (0, settings_1.settings)(this.db)).target, id]);
    }
    async resume() {
        await this.db.query('UPDATE drama_report_scan SET blocked=NULL,next_scan=NOW() WHERE target=?', [(await (0, settings_1.settings)(this.db)).target]);
        return { resumed: true };
    }
};
exports.DramaReportService = DramaReportService;
__decorate([
    (0, schedule_1.Interval)(10000),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DramaReportService.prototype, "scan", null);
__decorate([
    (0, schedule_1.Interval)(3000),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DramaReportService.prototype, "send", null);
exports.DramaReportService = DramaReportService = DramaReportService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(1, (0, common_1.Inject)(redis_module_1.REDIS_CLIENT)),
    __metadata("design:paramtypes", [typeorm_1.DataSource, Object])
], DramaReportService);
//# sourceMappingURL=report.service.js.map