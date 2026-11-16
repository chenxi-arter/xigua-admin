import { Repository } from 'typeorm';
import { RedisClientType } from 'redis';
import { User } from '../../user/entity/user.entity';
import { RefreshToken } from '../../auth/entity/refresh-token.entity';
import { WatchLog } from '../../video/entity/watch-log.entity';
import { UserOnlineDaily } from '../../user/entity/user-online-daily.entity';
import { GuestPurgeStatsService } from '../services/guest-purge-stats.service';
import { GuestRetentionService } from '../services/guest-retention.service';
type AdminUserMutationBody = Partial<Pick<User, 'email' | 'first_name' | 'last_name' | 'username' | 'nickname' | 'photo_url' | 'is_active'>>;
export declare class AdminUsersController {
    private readonly userRepo;
    private readonly refreshTokenRepo;
    private readonly watchLogRepo;
    private readonly onlineDailyRepo;
    private readonly redisClient;
    private readonly guestRetentionService;
    private readonly purgeStats;
    constructor(userRepo: Repository<User>, refreshTokenRepo: Repository<RefreshToken>, watchLogRepo: Repository<WatchLog>, onlineDailyRepo: Repository<UserOnlineDaily>, redisClient: RedisClientType | null, guestRetentionService: GuestRetentionService, purgeStats: GuestPurgeStatsService);
    list(page?: number, size?: number, startDate?: string, endDate?: string, createdStartDate?: string, createdEndDate?: string, loginCount?: string, minLoginCount?: string, maxLoginCount?: string, watchDurationRange?: string, minWatchMinutes?: string, maxWatchMinutes?: string, onlineDurationRange?: string, minOnlineMinutes?: string, maxOnlineMinutes?: string, minOnlineDays?: string, maxOnlineDays?: string, isPwa?: string): Promise<{
        total: number;
        items: {
            loginCount: number;
            lastLoginAt: Date | null;
            lastLoginIp: string | null;
            lastLoginDevice: string | null;
            activeLogins: number;
            totalOnlineDuration: number;
            totalOnlineMinutes: number;
            onlineDays: number;
            totalWatchDuration: number;
            totalWatchMinutes: number;
            lastActiveAt: Date | null;
            isOnline: boolean;
            id: number;
            email: string;
            telegram_id: number;
            shortId: string;
            first_name: string;
            last_name: string;
            username: string;
            nickname: string;
            photo_url: string | null;
            is_active: boolean;
            isGuest: boolean;
            isPwa: boolean;
            created_at: Date;
        }[];
        page: number;
        size: number;
    }>;
    guestPurgeStats(startDate?: string, endDate?: string): Promise<{
        startDate: string;
        endDate: string;
        rangeDeleted: number;
        daily: {
            date: string;
            deletedUsers: number;
        }[];
        totalDeleted: number;
        todayDeleted: number;
        last7DaysDeleted: number;
        monthDeleted: number;
        policy: {
            inactiveMonths: number;
            inactiveDays: number;
            enabled: boolean;
            schedule: string;
        };
        firstRecordDate: string | null;
    }>;
    previewGuestPurge(inactiveMonths?: string): Promise<import("../services/guest-retention.service").GuestPurgePreview>;
    runGuestPurge(body?: {
        inactiveMonths?: number;
        batchSize?: number;
        maxPerRun?: number;
        dryRun?: boolean;
    }): Promise<import("../services/guest-retention.service").GuestPurgePreview | import("../services/guest-retention.service").GuestPurgeResult>;
    get(id: string, startDate?: string, endDate?: string): Promise<{
        lastLoginAt: Date | null;
        lastLoginIp: string | null;
        lastLoginDevice: string | null;
        activeLogins: number;
        totalWatchDuration: number;
        lastActiveAt: Date | null;
        isOnline: boolean;
        onlineDaily: {
            userId: number;
            startDate: string;
            endDate: string;
            totalOnlineDuration: number;
            totalWatchDuration: number;
            days: {
                date: string;
                onlineDuration: number;
                watchDuration: number;
                onlineHours: number;
                onlineMinutes: number;
                watchHours: number;
                watchMinutes: number;
            }[];
        };
        id: number;
        email: string;
        telegram_id: number;
        shortId: string;
        first_name: string;
        last_name: string;
        username: string;
        nickname: string;
        photo_url: string | null;
        is_active: boolean;
        isGuest: boolean;
        isPwa: boolean;
        created_at: Date;
    } | null>;
    loginLogs(id: string, page?: number, size?: number): Promise<{
        total: number;
        items: RefreshToken[];
        page: number;
        size: number;
        userSummary: {
            userId: number;
            totalOnlineDuration: number;
            isOnline: boolean;
            lastActiveAt: string | null;
        };
    }>;
    create(body: AdminUserMutationBody): Promise<User>;
    update(id: string, body: AdminUserMutationBody): Promise<User | null>;
    remove(id: string): Promise<{
        success: boolean;
    }>;
    onlineDaily(id: string, startDate?: string, endDate?: string): Promise<{
        userId: number;
        startDate: string;
        endDate: string;
        totalOnlineDuration: number;
        totalWatchDuration: number;
        days: {
            date: string;
            onlineDuration: number;
            watchDuration: number;
            onlineHours: number;
            onlineMinutes: number;
            watchHours: number;
            watchMinutes: number;
        }[];
    }>;
    private getOnlineDailyStats;
    private pickUserMutationFields;
    private toSafeUser;
    private parseDateBoundary;
    private parseBeijingDateBoundary;
    private parseOptionalNumber;
    private parseDurationRange;
    private clearUserOnlineCache;
    private formatDateOnly;
    private getBeijingDateOnly;
    private formatBeijingDateTimeNow;
    private countUsersOnly;
    private batchLoadLastRefreshTokens;
    private batchLoadOnlineLast;
}
export {};
