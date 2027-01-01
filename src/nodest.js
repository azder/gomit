import {cwd} from 'node:process';
import NT from 'node:test';
import {pathToFileURL} from 'node:url';
import NU from 'node:util';

const site = (() => {
    const S_META_URL = import.meta.url;
    const S_ROOT_URL = `${pathToFileURL(cwd()).href}/`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const RE_SOURCE_SITE = new RegExp(`${S_ROOT_URL}([^:)]+:\\d+:\\d+)`);

    return () => {
        //

        const stackTraceLimit = Error.stackTraceLimit;
        Error.stackTraceLimit = 3; // to only do the minimal necessary work
        const raw = new Error().stack;
        Error.stackTraceLimit = stackTraceLimit;

        const s =
            String(raw ?? '')
                .split('\n')
                .slice(1)
                .find(line => !line.includes(S_META_URL))
                ?.match(RE_SOURCE_SITE)?.[1] ?? '';

        return s ? ` @ ${s}` : '';
    };
})();

const noop = Object.freeze(() => void 1);
const ident = Object.freeze($ => $);

const MT = Object.freeze({
    array: Object.freeze([]),
    object: Object.freeze({}),
    string: '',
    noop,
    ident,
});

const ut4 = st => {
    const fromCallOntoView = $ =>
        Object.freeze({
            call: $,
            opts: $?.arguments?.[0],
            args: $?.arguments,
            result: $?.result,
            error: $?.error,
        });

    return Object.freeze({
        nth: $ => fromCallOntoView(st.calls.at($ ?? 0)),

        get numCalls() {
            return st.callCount();
        },
        get fst() {
            return fromCallOntoView(st.calls.at(0));
        },
        get lst() {
            return fromCallOntoView(st.calls.at(-1));
        },
        get all() {
            return Object.freeze({
                calls: st.calls,
                opts: st.calls.map(c => c?.arguments?.[0]),
                args: st.calls.map(c => c?.arguments),
                results: st.calls.map(c => c?.result),
                errors: st.calls.map(c => c?.error),
            });
        },
    });
};

const format4 = $ => {
    const inspect = $?.inspect ?? NU.inspect;
    const depth = $?.depth ?? null;
    const breakLength = $?.breakLength ?? Infinity;

    return $ => ('string' === typeof $ ? $ : inspect($, {depth, breakLength}));
};

const spy4 = $ => {
    //

    const mock = $?.mock ?? NT.mock;

    return $ => {
        //

        const impl = 'function' === typeof $ ? $ : $?.impl;
        const opts = 'function' === typeof $ ? void 1 : $;

        const fn = mock.fn(impl, opts); // mock from node

        const mk = (...$$) => fn(...$$); // mock wrapper
        const st = fn.mock; // state, stats, status
        let ut;

        return {
            fn,
            mk,
            st,
            get ut() {
                return (ut ??= ut4(st));
            },
            impl,
            opts,
        };
    };
};

export const nodest = $ => {
    //

    const it = $?.it ?? NT.it;

    const spy = spy4($);
    const f = format4($);

    const test = (...$$) => {
        const len = $$.length;

        const tester = $$[len - 1];
        if ('function' !== typeof tester) throw new TypeError('Bad test function');

        const cases = $$[len - 2];
        const tabled = Array.isArray(cases);

        const tail = $$[tabled ? len - 3 : len - 2];
        const head = $$[tabled ? len - 4 : len - 3];

        // options
        const opts = ('string' === typeof tail ? {tag: tail} : tail) ?? {};
        const tag = String(('string' === typeof head ? head : opts?.tag) ?? '').trim();

        const at = opts?.skip ? '' : site();

        if (!tabled) {
            return void it(tag ? `${tag}${at}` : at.trimStart(), opts, tester);
        }

        const t = tag && `${tag} `;
        const count = cases.length;
        const width = String(count).length;

        for (let i = 0; i < count; i += 1) {
            //

            const c = cases[i];
            const n = String(i + 1).padStart(width, '0');
            if (!Array.isArray(c)) {
                throw new TypeError(`Bad case ${n}, array expected.`);
            }

            const name = [`${n}: `, t, f(c[0]), ' <- ', f(c.slice(1)), at].join('');

            it(name, opts, () => tester(...c));
        }
    };

    return {noop, test, t: test, it: test, each: test, spy, MT};
};
