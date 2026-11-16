"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_INACTIVE_MONTHS = exports.MIN_INACTIVE_MONTHS = exports.DEFAULT_INACTIVE_MONTHS = void 0;
exports.getGuestPurgePolicy = getGuestPurgePolicy;
exports.DEFAULT_INACTIVE_MONTHS = 3;
exports.MIN_INACTIVE_MONTHS = 2;
exports.MAX_INACTIVE_MONTHS = 60;
function getGuestPurgePolicy() {
    const raw = Number(process.env.GUEST_PURGE_INACTIVE_MONTHS);
    const configured = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : exports.DEFAULT_INACTIVE_MONTHS;
    const inactiveMonths = configured > 0
        ? Math.min(exports.MAX_INACTIVE_MONTHS, Math.max(exports.MIN_INACTIVE_MONTHS, configured))
        : exports.DEFAULT_INACTIVE_MONTHS;
    return {
        inactiveMonths,
        inactiveDays: inactiveMonths * 30,
        enabled: process.env.GUEST_PURGE_ENABLED === 'true',
        schedule: '每天 04:30（北京时间）',
    };
}
//# sourceMappingURL=guest-purge-policy.js.map