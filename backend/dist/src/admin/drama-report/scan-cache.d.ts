import { RedisClientType } from 'redis';
import { Config } from './config';
export declare class ScanCache {
    private client;
    private readonly prefix;
    private readonly rules;
    constructor(client: RedisClientType | null | undefined, c: Config);
    private bounded;
    hits(rows: {
        id: number;
        import_key: string;
        fingerprint: string;
        stamp: string;
    }[]): Promise<Set<number>>;
    remember(rows: {
        id: number;
        import_key: string;
        fingerprint: string;
    }[], checked: string): Promise<void>;
}
