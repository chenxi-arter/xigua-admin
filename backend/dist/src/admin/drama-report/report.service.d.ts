import { PlanInput } from './automatic';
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
        languageCodes: string[];
        tags: number;
    }>;
    private run;
    scan(): Promise<void>;
    automatic(): Promise<{
        revision: number;
        configured: boolean;
        limits: {
            readonly maxDaily: 10000;
            readonly minInterval: 10;
            readonly maxInterval: 86400;
        };
        base: string;
        scope: string;
        enabled: boolean;
        quota: {
            dailyLimit: number;
            used: number;
            intervalSeconds: number;
            waitSeconds: number;
            paused: boolean;
        };
        pending: number;
        active: {} | null;
        upcoming: unknown[];
        scan: {
            blocked: string | null;
            completed_at: string | null;
            next_scan: string | null;
        };
    }>;
    changePlan(input: PlanInput, adminId: number): Promise<{
        revision: number;
        configured: boolean;
        limits: {
            readonly maxDaily: 10000;
            readonly minInterval: 10;
            readonly maxInterval: 86400;
        };
        base: string;
        scope: string;
        enabled: boolean;
        quota: {
            dailyLimit: number;
            used: number;
            intervalSeconds: number;
            waitSeconds: number;
            paused: boolean;
        };
        pending: number;
        active: {} | null;
        upcoming: unknown[];
        scan: {
            blocked: string | null;
            completed_at: string | null;
            next_scan: string | null;
        };
    }>;
    upload(id: number, revision: number): Promise<{
        accepted: boolean;
    }>;
    send(): Promise<void>;
    private process;
    private manualList;
    status(pageNo: number, state: string, seriesId: number, keyword?: string): Promise<{
        counts: {
            [k: string]: number;
        };
        total: number;
        rows: Record<string, unknown>[];
        revision: number;
        warning: string;
        enabled: boolean;
        scope: string;
        scan: null;
    } | {
        revision: number;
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
    resume(): Promise<{
        resumed: boolean;
    }>;
}
export {};
