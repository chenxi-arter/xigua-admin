import { Config } from './config';
export type RemoteRow = Record<string, unknown> & {
    name?: string;
    source_site?: string;
    common_video?: Record<string, unknown>;
    language_videos?: unknown[];
    translations?: Record<string, unknown>[];
    subtitles?: {
        language: string;
        subtitle_url: string;
        subtitle_name?: string;
        format: string;
        subtitle_position: number;
        status: number;
    }[];
};
export declare function positive(value: unknown): number;
export declare class Remote {
    private readonly config;
    constructor(config: Pick<Config, 'base' | 'token'> & {
        rules?: Config['rules'];
        manual?: boolean;
    });
    call<T = RemoteRow>(path: string, body?: object, query?: Record<string, string | number>): Promise<T>;
    list(path: string, params: Record<string, string | number>): Promise<RemoteRow[]>;
    private codes?;
    languages(): Promise<Set<string>>;
    private catalog?;
    tagCatalog(): Promise<Map<number, string>>;
    resolveTags(names: string[], overrides: Record<string, number>): Promise<{
        tagIds: string;
        skipped: number;
    }>;
    category(name: string): Promise<{
        sourceId: number;
        categoryId: number;
    }>;
}
