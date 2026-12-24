import { DramaReportService } from './report.service';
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
        tags: number;
    }>;
    list(page: string, state: string, id: string): Promise<{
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
    retry(req: AdminRequest, id: number): Promise<{
        queued: boolean;
    }>;
    resume(req: AdminRequest): Promise<{
        resumed: boolean;
    }>;
    private adminId;
}
export {};
