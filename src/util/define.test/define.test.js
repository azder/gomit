import {nodest} from '#src/nodest.js';
import {define} from '#src/util/define.util.js';
import assert from 'node:assert/strict';
import {describe} from 'node:test';

const {noop, spy, t, MT} = nodest();

const ED = 'define.util.js define';

const SPEC = Object.freeze({
    isStr: Object.freeze($ => 'string' === typeof $ && Boolean($.trim())),
    trimPass: Object.freeze($ =>
        'string' === typeof $ ? {pass: $.trim(), fail: null} : {pass: null, fail: 'Not a string'},
    ),
});

describe('function define', () => {
    t('exists', () => void assert.equal(typeof define, 'function'));

    t('attaches non-enumerable name, meta, and impl properties onto wrapper', () => {
        const impl = $ => ({pass: $.x, fail: null});
        const meta = {name: 'readItem', url: 'file:///src/item.js', schema: {x: SPEC.isStr}};
        const wrapped = define(meta, impl);

        assert.equal(wrapped.name, 'readItem');
        assert.equal(wrapped.meta, meta);
        assert.equal(wrapped.impl, impl);
        assert.deepEqual(Object.keys(wrapped), MT.array);
    });

    t('falls back to fn.name or <anonymous> if meta.name is omitted', () => {
        const namedFn = $ => $;
        assert.equal(define({schema: MT.object}, namedFn).name, 'namedFn');
        assert.equal(define({schema: MT.object}, $ => $).name, '<anonymous>');
    });

    t('returns poop wrapper if target fn is not a function or schema is missing', () => {
        const badTarget = define({name: 'bad', schema: MT.object}, null)();
        const badSchema = define({name: 'noSchema'}, noop)();

        assert.equal(badTarget.pass, null);
        assert.equal(badTarget.fail.endsWith(`${ED} E.target: Target must be a function, got `), true);
        assert.equal(badSchema.pass, null);
        assert.equal(badSchema.fail.endsWith(`${ED} E.schema: Missing schema for noSchema`), true);
    });

    t('injects cached E proxy, FTAG, loggers, and $$ tuple into fn', () => {
        const debug = spy(noop);
        const warn = spy(noop);
        const customErr = spy(noop);
        const firstArg = {name: '  ok  ', L: {debug: debug.mk, warn: warn.mk, error: noop}, logE: customErr.mk};
        const wrapped = define({name: 'probe', url: 'file:///src/probe.js', schema: {name: SPEC.trimPass}}, $ => {
            assert.equal($.E.read, $.E.read);
            assert.equal($.E.read, 'file:///src/probe.js probe E.read');
            assert.equal($.FTAG, 'probe');
            assert.deepEqual($.$$, [firstArg, 'extra']);
            $.logD('d1');
            $.logW('w1');
            $.logE('e1');
            return {pass: $.name, fail: null};
        });

        const actual = wrapped(firstArg, 'extra');
        assert.deepEqual(actual, {pass: 'ok', fail: null});
        assert.deepEqual(debug.ut.fst.args, ['probe', 'd1']);
        assert.deepEqual(warn.ut.fst.args, ['probe', 'w1']);
        assert.deepEqual(customErr.ut.fst.args, ['e1']);
    });

    t('catches thrown errors inside fn and wraps into toss outcome with E.uncaught', () => {
        const boom = new Error('boom');
        const wrapped = define({name: 'crash', schema: MT.object}, () => {
            throw boom;
        });
        const actual = wrapped();

        assert.equal(actual.pass, boom);
        assert.equal(actual.fail.endsWith(`${ED} E.uncaught: crash (boom)`), true);
    });

    t(
        'validates context via object or function schema before invoking fn',
        [
            [{pass: 'hi', fail: null}, {name: 'echo', schema: {val: SPEC.isStr}}, {val: 'hi'}],
            [{pass: 42, fail: null}, {name: 'custom', schema: $ => ({pass: $.n * 2, fail: null})}, {n: 21}],
            [{pass: null, fail: `${ED} E.args: echo: val`}, {name: 'echo', schema: {val: SPEC.isStr}}, {val: '   '}],
        ],
        (result, options, context) => {
            const wrapped = define(options, $ => ({pass: $.val ?? $, fail: null}));
            const actual = wrapped(context);

            assert.equal(actual.pass, result.pass);
            assert.equal(null === result.fail ? null === actual.fail : actual.fail.endsWith(result.fail), true);
        },
    );
});
