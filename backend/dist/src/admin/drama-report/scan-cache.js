"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScanCache = void 0;
const config_1 = require("./config");
const TTL_SECONDS = 7 * 24 * 3600;
class ScanCache {
    client;
    prefix;
    rules;
    constructor(client, c) {
        this.client = client;
        this.prefix = 'drama-report:v2:' + c.target + ':';
        this.rules = (0, config_1.digest)(c.rules);
    }
    async bounded(operation) {
        if (!this.client?.isReady)
            return;
        let timer;
        try {
            return await Promise.race([
                operation(),
                new Promise((resolve) => {
                    timer = setTimeout(() => resolve(undefined), 400);
                }),
            ]);
        }
        catch {
            return undefined;
        }
        finally {
            if (timer)
                clearTimeout(timer);
        }
    }
    async hits(rows) {
        const result = new Set();
        if (!rows.length)
            return result;
        const values = await this.bounded(() => this.client.mGet(rows.map((row) => this.prefix + row.id)));
        rows.forEach((row, index) => {
            const value = values?.[index];
            if (!value)
                return;
            const [signature, checked] = value.split('|');
            if (signature === (0, config_1.digest)([this.rules, row.import_key, row.fingerprint]) &&
                /^\d{14}$/.test(checked) &&
                row.stamp < checked)
                result.add(row.id);
        });
        return result;
    }
    async remember(rows, checked) {
        if (!rows.length)
            return;
        await this.bounded(async () => {
            const pipeline = this.client.multi();
            for (const row of rows) {
                const signature = (0, config_1.digest)([this.rules, row.import_key, row.fingerprint]);
                pipeline.set(this.prefix + row.id, signature + '|' + checked, {
                    EX: TTL_SECONDS,
                });
            }
            return pipeline.execAsPipeline();
        });
    }
}
exports.ScanCache = ScanCache;
//# sourceMappingURL=scan-cache.js.map