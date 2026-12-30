import { Config } from './config';
import { Remote } from './remote';
import { Prepared } from './source';
export declare class DeferredReport extends Error {
}
export interface Checkpoint {
    admit: () => Promise<boolean>;
    beforePublish: () => Promise<void>;
    drama_id: number | null;
    lookup_title: string | null;
    save: (patch: Record<string, number | string>) => Promise<void>;
    log: (state: string, message: string, episode?: number, fingerprint?: string) => Promise<void>;
}
export declare function sync(api: Remote, input: Prepared, r: Config['rules'], cp: Checkpoint): Promise<string>;
