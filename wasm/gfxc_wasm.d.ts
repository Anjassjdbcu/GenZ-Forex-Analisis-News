/* tslint:disable */
/* eslint-disable */

export function analyze_market_json(candles_json: string, config_json: string): string;

export function calculate_lot_json(req_json: string): string;

export function engine_version(): string;

export function payment_precheck_json(plan: string, tx_hash: string): string;

export function profile_storage_keys_json(): string;

export function resample_candles_json(candles_json: string, bucket_seconds: number): string;

export function resolve_profile_view_json(input_json: string): string;

export function verify_bep20_receipt_json(input_json: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly analyze_market_json: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly calculate_lot_json: (a: number, b: number) => [number, number, number, number];
    readonly engine_version: () => [number, number];
    readonly payment_precheck_json: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly profile_storage_keys_json: () => [number, number, number, number];
    readonly resample_candles_json: (a: number, b: number, c: number) => [number, number, number, number];
    readonly resolve_profile_view_json: (a: number, b: number) => [number, number, number, number];
    readonly verify_bep20_receipt_json: (a: number, b: number) => [number, number, number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
