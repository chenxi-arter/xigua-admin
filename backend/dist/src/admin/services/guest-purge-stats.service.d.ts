import { EntityManager, Repository } from 'typeorm';
import { User } from '../../user/entity/user.entity';
export declare class GuestPurgeStatsService {
    private readonly userRepo;
    private readonly logger;
    constructor(userRepo: Repository<User>);
    private today;
    recordDeleted(manager: EntityManager, count: number): Promise<void>;
    getSummary(): Promise<{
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
    getSummaryOrEmpty(): Promise<Awaited<ReturnType<GuestPurgeStatsService['getSummary']>>>;
    private parseDate;
    getDailyStats(startDate?: string, endDate?: string): Promise<{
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
}
