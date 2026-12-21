"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportLog = void 0;
class ReportLog {
    db;
    target;
    id;
    batch;
    rows = [];
    timer;
    pending = Promise.resolve();
    failure;
    constructor(db, target, id, batch) {
        this.db = db;
        this.target = target;
        this.id = id;
        this.batch = batch;
    }
    write = async (state, message, episode, fingerprint) => {
        if (this.failure)
            throw this.failure;
        this.rows.push([
            this.target,
            this.id,
            this.batch,
            state,
            message,
            episode ?? null,
            fingerprint ?? null,
        ]);
        if (this.rows.length >= 50 || !['sent', 'verified'].includes(state))
            return this.flush();
        if (!this.timer)
            this.timer = setTimeout(() => {
                void this.flush().catch(() => { });
            }, 10000);
    };
    async flush() {
        clearTimeout(this.timer);
        this.timer = undefined;
        if (this.rows.length) {
            const chunk = this.rows;
            this.rows = [];
            this.pending = this.pending.then(async () => {
                if (this.failure)
                    return;
                try {
                    await this.db.query(`INSERT INTO drama_report_log
           (target,series_id,batch_id,state,message,episode_no,fingerprint) VALUES ?`, [chunk]);
                }
                catch (e) {
                    this.failure = e instanceof Error ? e : new Error('日志写入失败');
                }
            });
        }
        await this.pending;
        if (this.failure)
            throw this.failure;
    }
}
exports.ReportLog = ReportLog;
//# sourceMappingURL=report-log.js.map