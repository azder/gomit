export const obj: <T extends gomit.Dict = gomit.Dict>($?: unknown) => T;
export const prop: <T extends Record<PropertyKey, unknown>, K extends keyof T>(key: K, object?: T | null) => T[K] | undefined;

export const pass: <T>($: T) => { pass: T; fail: null };
export const fail: <E>($: E) => { pass: null; fail: E };
export const toss: <E, P>(fail: E, pass: P) => { pass: P; fail: E };
export const flop: <E>(fail: E, outcome?: gomit.Outcome | null) => { pass: unknown; fail: E; stack: unknown[] };

export namespace bail {
    export const SKIP: unique symbol;
}

export const bail: (<P = unknown, F = unknown>($: {
    pass?: P | null;
    fail?: F | null;
    stack?: unknown[];
    slot?: unknown;
}) => { pass: P | null; fail: F | null; stack?: unknown[] }) & {
    readonly SKIP: typeof bail.SKIP;
};

export namespace outcome {
    export type Return<P = unknown, F = unknown> = gomit.Outcome<P, F>;
}

export const outcome: {
    <T>($: PromiseLike<T>): Promise<outcome.Return<Awaited<T>>>;
    <T, E = unknown>($: outcome.Return<T, E>): outcome.Return<T, E>;
    ($: Error): outcome.Return<Error, string>;
    <T>($: T): outcome.Return<T, null>;
};

/** Short for `fromObjectOntoKeys`. */
export const o2ks: ($?: object | null) => string[];

/** Short for `fromObjectOntoValues`. */
export const o2vs: <T = unknown>($?: Record<string, T> | null) => T[];

/** Short for `fromObjectOntoEntries`. */
export const o2kvs: <T = unknown>($?: Record<string, T> | null) => [string, T][];

/** Short for `fromObjectOntoEnumeratedEntries`. */
export const o2kves: <T = unknown>($?: Record<PropertyKey, T> | null) => [PropertyKey, T][];

/** Short for `fromObjectOntoAllEntries`. */
export const o2kvas: <T = unknown>($?: Record<PropertyKey, T> | null) => [PropertyKey, T][];

/** Short for `fromEntriesOntoObject`. */
export const kvs2o: <T = unknown>($?: Iterable<readonly [PropertyKey, T]> | null) => Record<string, T>;

/** Short for `fromEntryOntoKey`. */
export const kv2k: <K = unknown>($?: readonly [K, unknown] | null) => K;

/** Short for `fromEntryOntoVal`. */
export const kv2v: <V = unknown>($?: readonly [unknown, V] | null) => V;

export namespace prune {
    export const SKIP: unique symbol;
}

export const prune: (<T extends gomit.Dict = gomit.Dict>($?: T | null) => {
    [K in keyof T]: Exclude<T[K], typeof prune.SKIP>;
}) & {
    readonly SKIP: typeof prune.SKIP;
};

export const C: <T>($: T) => Readonly<T>;
export const fromObjectOntoDecommented: <T>($: T) => T;
