"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.manualBase = manualBase;
exports.isPublicAddress = isPublicAddress;
exports.resolveReceiver = resolveReceiver;
exports.publicRequest = publicRequest;
const common_1 = require("@nestjs/common");
const promises_1 = require("node:dns/promises");
const node_https_1 = require("node:https");
const node_net_1 = require("node:net");
const axios_1 = require("axios");
function manualBase(input) {
    const text = input.trim().replace(/\/+$/, '');
    try {
        if (text.length > 512 ||
            !/^https:\/\/[a-z\d.-]+(?::443)?(?:\/[a-z\d_~.-]+)*$/i.test(text))
            throw new Error();
        const u = new URL(text);
        const labels = u.hostname.split('.');
        if ((0, node_net_1.isIP)(u.hostname) ||
            labels.length < 2 ||
            u.hostname.length > 253 ||
            labels.some((part) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)) ||
            /\.(localhost|local|internal|home|lan|localdomain|arpa|onion)$/.test(u.hostname) ||
            text.split('/').some((v) => v === '.' || v === '..'))
            throw new Error();
        return u.href.replace(/\/+$/, '');
    }
    catch {
        throw new common_1.BadRequestException('只允许使用公网 HTTPS 域名和接口路径，不能含账号、参数、片段或非标准端口');
    }
}
const reserved = new node_net_1.BlockList();
for (const prefix of [
    '0.0.0.0/8',
    '10.0.0.0/8',
    '100.64.0.0/10',
    '127.0.0.0/8',
    '169.254.0.0/16',
    '172.16.0.0/12',
    '192.0.0.0/24',
    '192.0.2.0/24',
    '192.88.99.0/24',
    '192.168.0.0/16',
    '198.18.0.0/15',
    '198.51.100.0/24',
    '203.0.113.0/24',
    '224.0.0.0/3',
    '168.63.129.16/32',
    '2001::/23',
    '2001:db8::/32',
    '2002::/16',
    '3fff::/20',
]) {
    const [ip, bits] = prefix.split('/');
    reserved.addSubnet(ip, Number(bits), ip.includes(':') ? 'ipv6' : 'ipv4');
}
function isPublicAddress(ip) {
    const family = (0, node_net_1.isIP)(ip);
    if (family === 4)
        return !reserved.check(ip, 'ipv4');
    return (family === 6 && /^[23][0-9a-f]{3}:/i.test(ip) && !reserved.check(ip, 'ipv6'));
}
async function resolveReceiver(host) {
    const records = await (0, promises_1.lookup)(host, { all: true }).catch(() => []);
    if (!records.length || records.some((r) => !isPublicAddress(r.address)))
        throw new common_1.BadRequestException('上报域名解析失败或包含非公网地址');
    return records.find((r) => r.family === 4) ?? records[0];
}
const publicAgent = new node_https_1.Agent({
    keepAlive: true,
    autoSelectFamily: false,
    maxFreeSockets: 2,
    rejectUnauthorized: true,
    lookup(host, _options, callback) {
        void resolveReceiver(host).then(({ address, family }) => callback(null, address, family), () => callback(new Error('无法连接接收方'), '', 0));
    },
});
async function publicRequest(url, init) {
    if (url.protocol !== 'https:' || url.port || (0, node_net_1.isIP)(url.hostname))
        throw new Error('非法地址');
    const response = await axios_1.default.request({
        url: url.href,
        method: init.method,
        headers: init.headers,
        data: init.body,
        signal: init.signal,
        httpsAgent: publicAgent,
        proxy: false,
        maxRedirects: 0,
        maxContentLength: 8 * 1024 * 1024,
        responseType: 'text',
        validateStatus: () => true,
    });
    return new Response(response.data || null, { status: response.status });
}
//# sourceMappingURL=receiver.js.map