import { DataSource } from 'typeorm';
import type { RedisClientType } from 'redis';
import { SettingsInput } from './settings';
type ScanStatus = {
    last_id: number;
    completed_at: string | null;
    next_scan: string;
    stage: string | null;
    blocked: string | null;
};
export declare class DramaReportService {
    private db;
    private readonly redis?;
    constructor(db: DataSource, redis?: (RedisClientType | null) | undefined);
    private logger;
    private active;
    getSettings(): Promise<{
        manualEntry: boolean;
        restricted: boolean;
        allEpisodesFree: boolean;
        base: string;
        allowedBases: {
            value: string;
            label: string;
        }[];
        tokenConfigured: boolean;
        keyConfigured: boolean;
        enabled: boolean;
        scope: string;
        mediaHosts: string[];
        dailyLimit: number;
        intervalSeconds: number;
        paused: boolean;
        revision: number;
    }>;
    saveSettings(input: SettingsInput, adminId: number): Promise<{
        manualEntry: boolean;
        restricted: boolean;
        allEpisodesFree: boolean;
        base: string;
        allowedBases: {
            value: string;
            label: string;
        }[];
        tokenConfigured: boolean;
        keyConfigured: boolean;
        enabled: boolean;
        scope: string;
        mediaHosts: string[];
        dailyLimit: number;
        intervalSeconds: number;
        paused: boolean;
        revision: number;
    }>;
    testSettings(): Promise<{
        languages: number;
        tags: number;
    }>;
    private run;
    scan(): Promise<void>;
    send(): Promise<void>;
    private process;
    status(pageNo: number, state: string, seriesId: number): Promise<{
        warning: string;
        quota: {
            dailyLimit: number;
            used: number;
            intervalSeconds: number;
            waitSeconds: number;
            paused: boolean;
        };
        counts: {
            [k: string]: number;
        };
        scan: ScanStatus;
        total: number;
        rows: Record<string, unknown>[];
        enabled: boolean;
        scope: string;
    } | {
        warning: string;
        enabled: boolean;
        scope: string;
        scan: null;
        counts: {};
        rows: never[];
        total: number;
    }>;
    history(id: number): Promise<{
        state: string;
        episode_no: number | null;
    }[]>;
    retry(id: number): Promise<{
        queued: boolean;
    }>;
    resume(): Promise<{
        resumed: boolean;
    }>;
}
export {};
