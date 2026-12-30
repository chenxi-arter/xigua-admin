import { DramaReportService } from './report.service';
import type { PlanInput } from './automatic';
import type { SettingsInput } from './settings';
type AdminRequest = {
    admin?: {
        id: number;
    };
};
export declare class DramaReportController {
    private readonly reports;
    constructor(reports: DramaReportService);
    settings(req: AdminRequest): Promise<{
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
    update(req: AdminRequest, body: SettingsInput): Promise<{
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
    test(req: AdminRequest): Promise<{
        languages: number;
        languageCodes: string[];
        tags: number;
    }>;
    automatic(req: AdminRequest): Promise<{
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
    changePlan(req: AdminRequest, input: PlanInput): Promise<{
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
    list(page: string, state: string, id: string, view?: string, keyword?: string): Promise<{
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
        scan: {
            last_id: number;
            completed_at: string | null;
            next_scan: string;
            stage: string | null;
            blocked: string | null;
        };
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
    upload(req: AdminRequest, id: number, revision: number): Promise<{
        accepted: boolean;
    }>;
    private adminId;
}
export {};
