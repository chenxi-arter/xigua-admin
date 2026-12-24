import { DataSource, QueryRunner } from 'typeorm';
import { Db } from './query';
export type SettingsInput = {
    base: string;
    token?: string;
    paused: boolean;
    revision: number;
};
export declare function allowedBases(): string[];
export declare function settings(db: Db): Promise<{
    paused: boolean;
    revision: number;
    cipher: string | null;
    dailyLimit: number;
    intervalSeconds: number;
    base: string;
    target: string;
    enabled: boolean;
    scope: string;
}>;
export type Settings = Awaited<ReturnType<typeof settings>>;
export declare function credentials(s: Settings): {
    base: string;
    target: string;
    scope: string;
    token: string;
    manual: boolean;
};
export declare function publicSettings(db: Db): Promise<{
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
export declare function changeSettings(db: DataSource, input: SettingsInput, adminId: number): Promise<{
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
export declare const today = "DATE(UTC_TIMESTAMP()+INTERVAL 8 HOUR)";
export declare function usage(db: Db, s: Settings): Promise<{
    dailyLimit: number;
    used: number;
    intervalSeconds: number;
    waitSeconds: number;
    paused: boolean;
}>;
export declare function reserve(db: QueryRunner, s: Settings, id: number): Promise<boolean>;
