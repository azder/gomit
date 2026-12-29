import {first} from '#src/util/array.util.js';
import {noop, poop, tie} from '#src/util/function.util.js';
import {fail, o2kves, outcome, pass, toss} from '#src/util/object.util.js';
import {isFail, isFunction, isObject, isStringFilled} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

/**
 * Creates a cached error-tag proxy yielding `'url name E.<key>'`.
 * Each `<key>` must be unique within its `define()` block so `(url, name, key)` pinpoints a single failure site.
 *
 * @param {string} prefix
 * @returns {Record<PropertyKey, string>}
 */
const tag = prefix =>
    new Proxy(Object.create(null), {
        get: (target, prop) => (target[prop] ??= trm(`${prefix} E.${String(prop)}`)),
    });

/**
 * Self-diagnostic error tags for failures originating inside `define.util.js` itself.
 * A special case with short url in `'url name E.<key>'`
 *  because many errors will be reported by this utility
 * */
const ED = tag(
    `${str(import.meta.url)
        .split('/')
        .pop()} define`,
);

/**
 * Wraps a transformer or coercer function so its return value (or thrown error) is always an `Outcome` envelope.
 *
 * @template {(...$$: any[]) => any} F
 * @param {F} $
 * @returns {(...$$: Parameters<F>) => gomit.Outcome<Awaited<ReturnType<F>>, unknown>}
 */
export const coerce =
    $ =>
    (...$$) => {
        try {
            return outcome($(...$$));
        } catch (e) {
            return toss($?.name || `${ED.coerce} Problem wrapping into outcome`, e);
        }
    };

// Predicate rules fail if returning `false` or an `Outcome` with a non-nil `.fail`.
const isValBad = ([, v]) => false === v || (true !== v && isFail(v));

// Non-boolean-true results carry a coerced `.pass` value that replaces the raw input key.
const isValUntrue = ([, v]) => true !== v;

/**
 * Compiles a schema specification object into a reusable `object -> Outcome` validator and normalizer.
 *
 * Each entry in `spec` may be:
 * - A boolean predicate (`isStringFilled`, `isFunction`)
 * - A normalizing transform returning an `Outcome` (`coerce(arr)`, `$ => pass(trm($))`)
 * - A static `Outcome` binding (`pass(false)`)
 * - A nested `schema({...})` validator for sub-objects or injected `E` tag proxies
 *
 * @param {gomit.Dict} spec
 * @returns {($?: unknown) => gomit.Outcome<gomit.Dict, string>}
 */
export const schema = spec => {
    if (!isObject(spec)) return tie(poop, `${ED.spec}: Shape spec must be an object`);

    // Hoist entry enumeration to definition time so runtime calls avoid repeated reflection.
    const specKvs = o2kves(spec);

    return $ => {
        if (!isObject($)) return fail(`${ED.value} Expected an object`);

        const resultKvs = specKvs.map(([k, r]) => [k, isFunction(r) ? r($[k]) : r]);
        const failKvs = resultKvs.filter(isValBad);

        if (failKvs.length) {
            return fail(
                failKvs
                    .map(kv => {
                        const sKey = String(kv[0]);
                        const fail = kv[1]?.fail;
                        return isStringFilled(fail) ? `${sKey}: ${fail}` : sKey;
                    })
                    .join(', '),
            );
        }

        // Merge coerced `.pass` values over `$` while leaving plain `true` predicate keys untouched.
        return pass({
            ...$,
            ...resultKvs.filter(isValUntrue).reduce((acc, [key, val]) => ({...acc, [key]: val?.pass}), {}),
        });
    };
};

/**
 * Wraps `fn` with a definition-time contract `{ name, url, schema }`.
 *
 * Before running `schema`, `define` constructs `context` with:
 * - `E`: cached error-tag `Proxy` yielding `'<url> <name> E.<key>'`
 * - `FTAG`: resolved function tag (`meta.name` || `fn.name` || `'<anonymous>'`)
 * - `logD`, `logW`, `logE`: pre-bound logger methods (honoring direct `$.log*` overrides or defaulting to `noop`)
 * - `$$`: raw positional argument tuple
 *
 * Attaches non-enumerable `name`, `meta`, and `impl` properties onto the returned wrapper for introspection and testing.
 *
 * @example
 * export const readFile = define({
 *     name:   'readFile',
 *     url:    import.meta.url,
 *     schema: {
 *         E:            schema({ read: isStringFilled }),
 *         logW:         isFunction,
 *         readFileSync: isFunction,
 *         filePath:     isStringFilled,
 *     },
 * }, ({E, logW, readFileSync, filePath}) => {
 *     try {
 *         return pass(readFileSync(filePath, 'utf8'));
 *     } catch (e) {
 *         const msg = `${E.read}: Failed to read ${filePath}: ${e.message}`;
 *         logW(msg);
 *         return toss(msg, e);
 *     }
 * });
 *
 * @template {gomit.Dict} S
 * @template R
 * @param {define.Meta<S>} meta
 * @param {define.Fn<S, R>} fn
 */
export const define = (meta, fn) => {
    if (!isFunction(fn)) return tie(poop, `${ED.target}: Target must be a function, got ${str(fn)}`);

    const ms = meta?.schema;
    const FTAG = trm(meta?.name) || trm(fn.name) || '<anonymous>';

    const validate = isFunction(ms) ? ms : isObject(ms) ? schema(ms) : null;
    if (!validate) return tie(poop, `${ED.schema}: Missing schema for ${FTAG}`);

    const E = tag(trm(`${str(meta.url)} ${FTAG}`));

    const wrapper = (...$$) => {
        const $ = first($$) ?? {};

        const context = {
            ...$,
            E,
            FTAG,
            logD: isFunction($.logD) ? $.logD : isFunction($.L?.debug) ? tie($.L.debug, FTAG) : noop,
            logW: isFunction($.logW) ? $.logW : isFunction($.L?.warn) ? tie($.L.warn, FTAG) : noop,
            logE: isFunction($.logE) ? $.logE : isFunction($.L?.error) ? tie($.L.error, FTAG) : noop,
            $$,
        };

        const rValid = validate(context);
        if (isFail(rValid)) return fail(`${ED.args}: ${FTAG}: ${rValid.fail}`);

        try {
            return fn(rValid.pass);
        } catch (e) {
            return toss(`${ED.uncaught}: ${FTAG} (${e.message})`, e);
        }
    };

    Object.defineProperty(wrapper, 'name', {value: FTAG});
    Object.defineProperty(wrapper, 'meta', {value: meta});
    Object.defineProperty(wrapper, 'impl', {value: fn});

    return wrapper;
};
