export interface CacheOptions {
    /** Time to live in seconds. Defaults to 48 hours. */
    ttl?: number;
}
declare function set(key: string, value: unknown, options?: CacheOptions): Promise<void>;
declare function get<T = unknown>(key: string): Promise<T | null>;
declare function reset(key: string): Promise<void>;
declare function has(key: string): Promise<boolean>;
declare function clear(): Promise<void>;
declare const cache: {
    set: typeof set;
    get: typeof get;
    reset: typeof reset;
    has: typeof has;
    clear: typeof clear;
};
export default cache;
export { set, get, reset, has, clear };
