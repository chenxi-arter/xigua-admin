export declare const DEFAULT_INACTIVE_MONTHS = 3;
export declare const MIN_INACTIVE_MONTHS = 2;
export declare const MAX_INACTIVE_MONTHS = 60;
export declare function getGuestPurgePolicy(): {
    inactiveMonths: number;
    inactiveDays: number;
    enabled: boolean;
    schedule: string;
};
