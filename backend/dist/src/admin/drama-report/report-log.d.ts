import { QueryRunner } from 'typeorm';
export declare class ReportLog {
    private db;
    private target;
    private id;
    private batch;
    private rows;
    private timer?;
    private pending;
    private failure?;
    constructor(db: QueryRunner, target: string, id: number, batch: string);
    write: (state: string, message: string, episode?: number, fingerprint?: string) => Promise<void>;
    flush(): Promise<void>;
}
