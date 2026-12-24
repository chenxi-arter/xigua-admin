import type { LookupAddress } from 'node:dns';
export declare function manualBase(input: string): string;
export declare function isPublicAddress(ip: string): boolean;
export declare function resolveReceiver(host: string): Promise<LookupAddress>;
export declare function publicRequest(url: URL, init: {
    method: string;
    headers: Record<string, string>;
    signal: AbortSignal;
    body?: string;
}): Promise<Response>;
