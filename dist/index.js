"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.set = set;
exports.get = get;
exports.reset = reset;
exports.has = has;
exports.clear = clear;
const crypto_1 = require("./crypto");
const storage_1 = require("./storage");
const DEFAULT_TTL = 48 * 3600;
function assertBrowser() {
    if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) {
        throw new Error('secure-json-cache requires a browser with IndexedDB and Web Crypto');
    }
}
async function set(key, value, options = {}) {
    var _a;
    assertBrowser();
    if (!key)
        throw new Error('Cache key is required');
    const ttl = (_a = options.ttl) !== null && _a !== void 0 ? _a : DEFAULT_TTL;
    const expiresAt = Date.now() + ttl * 1000;
    const payload = { value, expiresAt };
    const encrypted = await (0, crypto_1.encrypt)(payload);
    await (0, storage_1.setItem)(key, encrypted);
}
async function get(key) {
    assertBrowser();
    if (!key)
        throw new Error('Cache key is required');
    const encrypted = await (0, storage_1.getItem)(key);
    if (!encrypted)
        return null;
    try {
        const payload = (await (0, crypto_1.decrypt)(encrypted));
        if (typeof (payload === null || payload === void 0 ? void 0 : payload.expiresAt) !== 'number') {
            await (0, storage_1.removeItem)(key);
            return null;
        }
        if (Date.now() > payload.expiresAt) {
            await (0, storage_1.removeItem)(key);
            return null;
        }
        return payload.value;
    }
    catch {
        return null;
    }
}
async function reset(key) {
    assertBrowser();
    if (!key)
        throw new Error('Cache key is required');
    await (0, storage_1.removeItem)(key);
}
async function has(key) {
    assertBrowser();
    if (!key)
        throw new Error('Cache key is required');
    const value = await get(key);
    return value != null;
}
async function clear() {
    assertBrowser();
    await (0, storage_1.clearItems)();
}
const cache = { set, get, reset, has, clear };
exports.default = cache;
