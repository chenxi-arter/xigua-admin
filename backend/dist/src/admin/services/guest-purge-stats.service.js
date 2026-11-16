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
var GuestPurgeStatsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GuestPurgeStatsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("../../user/entity/user.entity");
const guest_purge_policy_1 = require("./guest-purge-policy");
const DAY = 86400000;
let GuestPurgeStatsService = GuestPurgeStatsService_1 = class GuestPurgeStatsService {
    userRepo;
    logger = new common_1.Logger(GuestPurgeStatsService_1.name);
    constructor(userRepo) {
        this.userRepo = userRepo;
    }
    today() {
        return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    }
    async recordDeleted(manager, count) {
        if (count === 0)
            return;
        if (!Number.isSafeInteger(count) || count < 0)
            throw new Error('无效的清理人数');
        await manager.query(`INSERT INTO guest_purge_daily_stats (stat_date, deleted_guest_count)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE deleted_guest_count = deleted_guest_count + VALUES(deleted_guest_count)`, [this.today(), count]);
    }
    async getSummary() {
        const today = this.today();
        const weekStart = new Date(Date.parse(today) - 6 * DAY).toISOString().slice(0, 10);
        const monthStart = `${today.slice(0, 7)}-01`;
        const rows = await this.userRepo.query(`SELECT COALESCE(SUM(deleted_guest_count), 0) AS totalDeleted,
              COALESCE(SUM(CASE WHEN stat_date = ? THEN deleted_guest_count ELSE 0 END), 0) AS todayDeleted,
              COALESCE(SUM(CASE WHEN stat_date >= ? AND stat_date <= ? THEN deleted_guest_count ELSE 0 END), 0) AS last7DaysDeleted,
              COALESCE(SUM(CASE WHEN stat_date >= ? AND stat_date <= ? THEN deleted_guest_count ELSE 0 END), 0) AS monthDeleted,
              DATE_FORMAT(MIN(stat_date), '%Y-%m-%d') AS firstRecordDate
       FROM guest_purge_daily_stats`, [today, weekStart, today, monthStart, today]);
        return {
            totalDeleted: Number(rows[0]?.totalDeleted ?? 0),
            todayDeleted: Number(rows[0]?.todayDeleted ?? 0),
            last7DaysDeleted: Number(rows[0]?.last7DaysDeleted ?? 0),
            monthDeleted: Number(rows[0]?.monthDeleted ?? 0),
            policy: (0, guest_purge_policy_1.getGuestPurgePolicy)(),
            firstRecordDate: (rows[0]?.firstRecordDate ?? null),
        };
    }
    async getSummaryOrEmpty() {
        try {
            return await this.getSummary();
        }
        catch (error) {
            this.logger.error(`[游客清理] 读取清理统计失败，首页按 0 显示: ${error?.message ?? error}`);
            return {
                totalDeleted: 0,
                todayDeleted: 0,
                last7DaysDeleted: 0,
                monthDeleted: 0,
                policy: (0, guest_purge_policy_1.getGuestPurgePolicy)(),
                firstRecordDate: null,
            };
        }
    }
    parseDate(value) {
        const time = Date.parse(`${value}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) ||
            new Date(time).toISOString().slice(0, 10) !== value) {
            throw new common_1.BadRequestException('日期格式必须为有效的 YYYY-MM-DD');
        }
        return time;
    }
    async getDailyStats(startDate, endDate) {
        const end = endDate ?? this.today();
        const endTime = this.parseDate(end);
        const start = startDate ?? new Date(endTime - 29 * DAY).toISOString().slice(0, 10);
        const startTime = this.parseDate(start);
        if (startTime > endTime || endTime - startTime >= 366 * DAY || end > this.today()) {
            throw new common_1.BadRequestException('日期范围须为过去至今天的连续 1–366 天');
        }
        const [summary, rows] = await Promise.all([
            this.getSummary(),
            this.userRepo.query(`SELECT DATE_FORMAT(stat_date, '%Y-%m-%d') AS date, deleted_guest_count AS deletedUsers
         FROM guest_purge_daily_stats WHERE stat_date >= ? AND stat_date <= ? ORDER BY stat_date`, [start, end]),
        ]);
        const counts = new Map(rows.map(row => [row.date, Number(row.deletedUsers)]));
        const daily = [];
        for (let time = startTime; time <= endTime; time += DAY) {
            const date = new Date(time).toISOString().slice(0, 10);
            daily.push({ date, deletedUsers: counts.get(date) ?? 0 });
        }
        return {
            ...summary, startDate: start, endDate: end,
            rangeDeleted: daily.reduce((sum, day) => sum + day.deletedUsers, 0),
            daily,
        };
    }
};
exports.GuestPurgeStatsService = GuestPurgeStatsService;
exports.GuestPurgeStatsService = GuestPurgeStatsService = GuestPurgeStatsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], GuestPurgeStatsService);
//# sourceMappingURL=guest-purge-stats.service.js.map