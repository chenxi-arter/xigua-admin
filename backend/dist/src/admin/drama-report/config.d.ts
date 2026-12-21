export declare class Pending extends Error {
}
export declare class RemoteFailure extends Error {
}
export declare class StopBatch extends RemoteFailure {
}
export declare class CategoryGap extends Pending {
}
export declare const digest: (value: unknown) => string;
export declare function destination(): {
    base: string;
    target: string;
    scope: string;
    enabled: boolean;
};
export declare function connection(token: string): {
    base: string;
    target: string;
    scope: string;
    token: string;
};
export declare function configuration(current: ReturnType<typeof connection>): {
    base: string;
    target: string;
    scope: string;
    token: string;
    rules: {
        mediaHosts: string[];
        business: {
            source_type: number;
            content_type: number;
            price_per_episode: number;
            trial_enabled: number;
            trial_episode_num: number;
            trial_duration_sec: number;
            is_vip_only: number;
        };
        site: string;
        updatePath: string;
        tags: Record<string, number>;
        languages: Record<string, string>;
        language: string;
        fallback: string;
    };
};
export type Config = ReturnType<typeof configuration>;
