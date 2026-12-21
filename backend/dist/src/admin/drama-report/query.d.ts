export type Db = {
    query(sql: string, params?: unknown[]): Promise<unknown>;
};
export type WriteResult = {
    affectedRows: number;
};
export declare function query<T>(db: Db, sql: string, params?: unknown[]): Promise<T>;
