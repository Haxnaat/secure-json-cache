export declare function setItem(key: string, value: string): Promise<void>;
export declare function getItem(key: string): Promise<string | null>;
export declare function removeItem(key: string): Promise<void>;
export declare function hasItem(key: string): Promise<boolean>;
export declare function clearItems(): Promise<void>;
export declare function getStoredCryptoKey(): Promise<CryptoKey | null>;
export declare function setStoredCryptoKey(key: CryptoKey): Promise<void>;
