"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = require("node:fs");
const dotenv_1 = require("dotenv");
const config_1 = require("../src/admin/drama-report/config");
const remote_1 = require("../src/admin/drama-report/remote");
async function check() {
    (0, dotenv_1.config)({ quiet: true });
    if (process.stdin.isTTY) {
        console.error('请通过密钥管理工具从标准输入提供临时令牌，或在后台测试已保存的连接。');
        process.exitCode = 1;
        return;
    }
    const client = new remote_1.Remote((0, config_1.connection)((0, node_fs_1.readFileSync)(0, 'utf8').trim()));
    const codes = await client.languages();
    const tags = await client.tagCatalog();
    console.log('鉴权通过，已读取', codes.size, '种语言，', tags.size, '个标签。');
}
check().catch((error) => {
    console.error(error instanceof config_1.RemoteFailure
        ? error.message
        : '请检查目标 HTTPS 地址及服务器令牌配置。');
    process.exitCode = 1;
});
//# sourceMappingURL=check-drama-report.js.map