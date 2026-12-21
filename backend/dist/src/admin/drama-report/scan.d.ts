import { QueryRunner } from 'typeorm';
import { Config } from './config';
import { ScanCache } from './scan-cache';
export declare function nextScanDelay(utcSeconds: number): number;
export declare function scanChanges(db: QueryRunner, c: Config, cache: ScanCache): Promise<void>;
