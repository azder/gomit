export const obj = $ => {
    //

    if (!$ || 'object' !== typeof $) return {};

    if (Object.prototype === Object.getPrototypeOf($)) return $;
    if (null === Object.getPrototypeOf($)) return $;

    return {};
};

export const prop = (key, object) => object?.[key];

export const pass = $ => ({pass: $, fail: null});
export const fail = $ => ({pass: null, fail: $});
export const toss = (fail, pass) => ({pass, fail});

export const flop = (fail, outcome) => {
    //

    const pass = outcome?.pass ?? null;
    const prev = outcome?.fail ?? null;
    const array = outcome?.stack;

    const stack = Array.isArray(array) ? [fail, ...array] : null !== prev ? [fail, prev] : [fail];
    const kept = 'symbol' === typeof pass && null !== prev ? prev : fail;

    return {pass, fail: kept, stack};
};

export const bail = $ => {
    //

    const pass = $?.pass ?? null;
    const fail = $?.fail ?? null;
    const stack = $?.stack;
    const slot = $?.slot;

    const stacked = Array.isArray(stack);
    const skip = bail.SKIP === slot;

    if (skip && stacked) return {pass, fail, stack};
    if (skip && !stacked) return {pass, fail};
    if (stacked) return {pass, fail, stack: [slot ?? fail, ...stack]};

    return {pass, fail, stack: [slot ?? fail]};
};
Object.defineProperty(bail, 'SKIP', {
    value: Symbol.for(`${bail.name}:SKIP`),
    configurable: false,
    enumerable: false,
    writable: false,
});

/**
 * Wraps any value, Error, or thenable into an outcome, passing through objects that already have `pass` or `fail`.
 */
export const outcome = $ => {
    try {
        if (!$) return pass($);
        if (Error.isError($)) return toss(outcome.name, $);
        if ('function' === typeof $?.then) return $.then(outcome, e => toss(outcome.name, e));

        if (Object.hasOwn($, 'pass') || Object.hasOwn($, 'fail')) return $;

        return pass($);
    } catch (e) {
        return toss(outcome.name, e);
    }
};

/** Short for `fromObjectOntoKeys`. */
export const o2ks = $ => Object.keys($ ?? {});

/** Short for `fromObjectOntoValues`. */
export const o2vs = $ => Object.values($ ?? {});

/** Short for `fromObjectOntoEntries`. */
export const o2kvs = $ => Object.entries($ ?? {});

/** Short for `fromObjectOntoEnumeratedEntries` (string + symbol enumerable entries). */
export const o2kves = $ => {
    if (!$ || 'object' !== typeof $) return [];

    const isEnum = Object.prototype.propertyIsEnumerable;
    const symbols = Object.getOwnPropertySymbols($).filter(s => isEnum.call($, s));

    return [...Object.entries($), ...symbols.map(s => [s, $[s]])];
};

/** Short for `fromObjectOntoAllEntries` (all own string + symbol entries via `Reflect.ownKeys`). */
export const o2kvas = $ => ($ && 'object' === typeof $ ? Reflect.ownKeys($).map(k => [k, $[k]]) : []);

/** Short for `fromEntriesOntoObject`. */
export const kvs2o = $ => Object.fromEntries('function' === typeof $?.[Symbol.iterator] ? $ : []);

/** Short for `fromEntryOntoKey`. */
export const kv2k = $ => $?.[0];

/** Short for `fromEntryOntoVal`. */
export const kv2v = $ => $?.[1];

export const prune = $ => kvs2o(o2kvs($).filter(kv => prune.SKIP !== kv2v(kv)));
Object.defineProperty(prune, 'SKIP', {
    value: Symbol.for(`${prune.name}:SKIP`),
    configurable: false,
    enumerable: false,
    writable: false,
});

export const C = $ => {
    if ($ && 'object' === typeof $ && !Object.isFrozen($)) {
        Object.freeze($);

        for (const item of o2vs($)) {
            C(item);
        }
    }
    return $;
};

export const fromObjectOntoDecommented = $ => {
    const isNotComment = $ => !kv2k($).startsWith('#');
    const deep = $ => [kv2k($), fromObjectOntoDecommented(kv2v($))];

    return null === $ || 'object' !== typeof $ ? $ : kvs2o(o2kvs($).filter(isNotComment).map(deep));
};
