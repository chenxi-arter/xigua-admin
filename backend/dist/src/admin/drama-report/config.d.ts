export declare class Pending extends Error {
}
export declare class RemoteFailure extends Error {
}
export declare class StopBatch extends RemoteFailure {
}
export declare class CategoryGap extends Pending {
}
export declare const digest: (value: unknown) => string;
export declare const automaticPlan: {
    dailyLimit: number;
    intervalSeconds: number;
};
export declare const planLimits: {
    readonly maxDaily: 10000;
    readonly minInterval: 10;
    readonly maxInterval: 86400;
};
export declare function validPlan(daily: number, interval: number): boolean;
export declare function reportMediaHosts(): string[];
export declare function destination(): {
    base: string;
    target: string;
    scope: string;
};
export declare function connection(token: string): {
    base: string;
    target: string;
    scope: string;
    token: string;
};
export declare function configuration(current: ReturnType<typeof connection> & {
    manual?: boolean;
}): {
    base: string;
    target: string;
    scope: string;
    token: string;
    rules: {
        mediaHosts: string[];
        contentTypes: Record<string, number>;
        business: {
            source_type: number;
            price_per_episode: number;
            trial_enabled: number;
            trial_episode_num: number;
            trial_duration_sec: number;
            is_vip_only: number;
        };
        site: "xiguashort";
        businessCategoryPrefix: "xg.";
        updatePath: string;
        tags: Record<string, number>;
        languages: Record<string, string>;
        language: string;
        fallback: string;
    };
    manual: boolean | undefined;
};
export type Config = ReturnType<typeof configuration>;
