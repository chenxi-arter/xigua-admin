import { Repository } from 'typeorm';
import { User } from '../../user/entity/user.entity';
import { RefreshToken } from '../../auth/entity/refresh-token.entity';
import { Series } from '../../video/entity/series.entity';
import { Episode } from '../../video/entity/episode.entity';
import { Banner } from '../../video/entity/banner.entity';
import { Comment } from '../../video/entity/comment.entity';
import { WatchProgress } from '../../video/entity/watch-progress.entity';
import { BrowseHistory } from '../../video/entity/browse-history.entity';
import { GuestPurgeStatsService } from '../services/guest-purge-stats.service';
import { AnalyticsService } from '../services/analytics.service';
import { WatchLogsCleanupService } from '../../video/services/watch-logs-cleanup.service';
export declare class AdminDashboardController {
    private readonly userRepo;
    private readonly rtRepo;
    private readonly seriesRepo;
    private readonly episodeRepo;
    private readonly bannerRepo;
    private readonly commentRepo;
    private readonly wpRepo;
    private readonly bhRepo;
    private readonly analyticsService;
    private readonly purgeStats;
    private readonly watchLogsCleanupService;
    constructor(userRepo: Repository<User>, rtRepo: Repository<RefreshToken>, seriesRepo: Repository<Series>, episodeRepo: Repository<Episode>, bannerRepo: Repository<Banner>, commentRepo: Repository<Comment>, wpRepo: Repository<WatchProgress>, bhRepo: Repository<BrowseHistory>, analyticsService: AnalyticsService, purgeStats: GuestPurgeStatsService, watchLogsCleanupService: WatchLogsCleanupService);
    overview(from?: string, to?: string): Promise<{
        users: {
            total: number;
            deletedGuestCount: number;
            deletedGuestToday: number;
            newToday: number;
            activeLogins: number;
            lastLoginAtLatest: Date | null;
        };
        guestPurge: {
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
        };
        series: {
            total: number;
        };
        episodes: {
            total: number;
        };
        banners: {
            total: number;
            totalClicks: number;
            totalImpressions: number;
            ctr: number;
        };
        comments: {
            total: number;
            newToday: number;
        };
        plays: {
            totalPlayCount: number;
            todayVisits: number;
        };
        range: {
            usersInRange: number;
            visitsInRange: number;
            playActiveInRange: number;
        } | undefined;
    }>;
    timeseries(from?: string, to?: string): Promise<{
        series: Record<string, any>[];
    }>;
    private mergeSeries;
    top(metric?: 'series_play' | 'series_visit', limit?: number, from?: string, to?: string): Promise<{
        items: {
            seriesId: number;
            title: string;
            visitCount: number;
        }[];
    } | {
        items: {
            seriesId: number;
            title: string;
            playCount: number;
        }[];
    }>;
    recent(limit?: number): Promise<{
        users: User[];
        series: Series[];
        episodes: Episode[];
        comments: Comment[];
    }>;
    getStats(): Promise<{
        code: number;
        data: {
            activeUsers: {
                dau: number;
                wau: number;
                mau: number;
                dau7DayAvg: number;
                sticky: number;
            };
            retention: {
                day1: {
                    totalUsers: number;
                    retainedUsers: number;
                    retentionRate: number;
                };
                day7: {
                    totalUsers: number;
                    retainedUsers: number;
                    retentionRate: number;
                };
            };
            content: {
                totalPlayCount: number;
                uniqueWatchedEpisodes: number;
                averagePlayCountPerEpisode: number;
            };
            watching: {
                averageWatchProgress: number;
                averageWatchPercentage: number;
                totalWatchTime: number;
                completionRate: number;
            };
            registration: {
                today: number;
                yesterday: number;
                last7Days: number;
                last30Days: number;
            };
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getActiveUsers(): Promise<{
        code: number;
        data: {
            dau: number;
            wau: number;
            mau: number;
            dau7DayAvg: number;
            sticky: number;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getRetention(retentionDays?: string, cohortDate?: string): Promise<{
        code: number;
        data: {
            totalUsers: number;
            retainedUsers: number;
            retentionRate: number;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getRetentionTrend(days?: string, retentionDays?: string): Promise<{
        code: number;
        data: {
            date: string;
            totalUsers: number;
            retainedUsers: number;
            retentionRate: number;
        }[];
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getContentStats(): Promise<{
        code: number;
        data: {
            totalPlayCount: number;
            uniqueWatchedEpisodes: number;
            averagePlayCountPerEpisode: number;
            top10Episodes: Array<{
                episodeId: number;
                shortId: string;
                title: string;
                playCount: number;
            }>;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getWatchStats(): Promise<{
        code: number;
        data: {
            totalWatchRecords: number;
            completedRecords: number;
            completionRate: number;
            averageWatchProgress: number;
            averageWatchPercentage: number;
            totalWatchTime: number;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    getWatchLogsStats(): Promise<{
        code: number;
        data: {
            totalLogs: number;
            logsOlderThan1Year: number;
            logsOlderThan6Months: number;
            logsOlderThan3Months: number;
            oldestLogDate: Date | null;
            newestLogDate: Date | null;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
    archiveWatchLogs(daysToKeep?: number, archiveBeforeDelete?: boolean): Promise<{
        code: number;
        data: {
            success: boolean;
            message: string;
            archivedCount: number;
            deletedCount: number;
            duration: number;
        };
        message: string;
        timestamp: string;
    } | {
        code: number;
        data: null;
        message: string;
        timestamp: string;
    }>;
}
