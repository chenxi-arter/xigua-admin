import { DataSource, QueryRunner } from 'typeorm';
import { Db } from './query';
import { Settings } from './settings';
export type PlanInput = {
    enabled: boolean;
    revision: number;
    dailyLimit: number;
    intervalSeconds: number;
    clearBlock?: boolean;
};
export declare function automaticStatus(db: Db): Promise<{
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
export declare function savePlan(db: DataSource, input: PlanInput, admin: number): Promise<{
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
export declare function claimAutomatic(db: QueryRunner, s: Settings, full: boolean): Promise<number | undefined>;
