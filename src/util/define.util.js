import {first} from '#src/util/array.util.js';
import {noop, poop, tie} from '#src/util/function.util.js';
import {fail, o2kves, outcome, toss} from '#src/util/object.util.js';
import {isFail, isFunction, isObject, isStringFilled} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

/**
 * Creates a cached error-tag proxy yielding `'url name E.<key>'`.
 * Each `<key>` must be unique within its `define()` block so `(url, name, key)` pinpoints a single failure site.
 */
const tag = prefix =>
    new Proxy(Object.create(null), {
        get: (target, prop) => (target[prop] ??= trm(`${prefix} E.${String(prop)}`)),
    });

/**
 * Special case, have it with short url in `'url name E.<key>'`
 *  because many errors will be reported by this utility
 *  */
const ED = tag(
    `${str(import.meta.url)
        .split('/')
        .pop()} define`,
);

export const coerce =
    $ =>
    (...$$) => {
        try {
            return outcome($(...$$));
        } catch (e) {
            return toss($?.name || `${ED.coerce} Problem wrapping into outcome`, e);
        }
    };

/**
 * Wraps `fn` with a configuration object `{name, url, schema}`.
 *
 * Always injects `E` (error tag proxy returning `'url name E.prop'`), `FTAG`, `logD`, `logW`, and `logE` into `$`.
 *
 * const readFile = define({
 *     name: 'readFile',
 *     url:  import.meta.url,
 *     schema: {
 *         L:            isLogger,                                              // composite predicate
 *         readFileSync: isFunction,                                            // type predicate
 *         filePath:     $ => isString($) && Boolean(trm($)),                   // non-empty string predicate
 *         onRead:       $ => pass(isFunction($) ? $ : noop),                   // optional callback with fallback
 *         filter:       $ => pass(isFunction($) ? $ : isString),               // optional predicate with fallback
 *         encoding:     $ => pass(trm($) || 'utf8'),                           // custom defaulting rule
 *         tags:         coerce(arr),                                           // point-free value coercion
 *         strict:       pass(false),                                           // static envelope binding
 *     },
 * }, $ => {
 *     const {E, FTAG, logD, logW, logE, readFileSync, filePath, onRead, filter, encoding, tags, strict} = $;
 *     ...
 *     // `${E.badPath}: can't find file` -> "io.util.js readFile E.badPath: can't find file"
 * });
 */
export const define = (meta, fn) => {
    if (!isFunction(fn)) return tie(poop, `${ED.target}: Target must be a function, got ${str(fn)}`);

    const schema = meta?.schema;
    const name = trm(meta?.name) || trm(fn.name) || '<anonymous>';

    if (!isObject(schema)) return tie(poop, `${ED.schema}: Missing schema for ${name}`);

    const E = tag(trm(`${str(meta.url)} ${name}`));
    const ruleEntries = o2kves(schema);

    const isValBad = ([, v]) => false === v || (true !== v && isFail(v));
    const isValUntrue = ([, v]) => true !== v;

    const wrapper = (...$$) => {
        const $ = first($$) ?? {};

        const results = ruleEntries.map(([k, r]) => [k, isFunction(r) ? r($[k]) : r]);
        const fails = results.filter(isValBad);

        if (fails.length) {
            const format = ([k, v]) => (isStringFilled(v?.fail) ? `${String(k)}: ${v.fail}` : String(k));
            return fail(`${ED.args}: ${name}: ${fails.map(format).join(', ')}`);
        }

        let arg;
        try {
            arg = {
                ...$,
                E,
                FTAG: name,
                logD: isFunction($.L?.debug) ? tie($.L.debug, name) : noop,
                logW: isFunction($.L?.warn) ? tie($.L.warn, name) : noop,
                logE: isFunction($.L?.error) ? tie($.L.error, name) : noop,
                ...results.filter(isValUntrue).reduce((acc, [key, val]) => ({...acc, [key]: val?.pass}), {}),
                $$,
            };
        } catch (e) {
            return toss(`${ED.prepare}: ${name} (${e.message})`, e);
        }

        try {
            return fn(arg);
        } catch (e) {
            return toss(`${ED.uncaught}: ${name} (${e.message})`, e);
        }
    };

    Object.defineProperty(wrapper, 'name', {value: name});
    Object.defineProperty(wrapper, 'meta', {value: meta});
    Object.defineProperty(wrapper, 'impl', {value: fn});

    return wrapper;
};
