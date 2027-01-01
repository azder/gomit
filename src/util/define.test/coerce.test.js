import {nodest} from '#src/nodest.js';
import {coerce} from '#src/util/define.util.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {each, MT} = nodest();

const EC = 'define.util.js coerce E.coerce:';

describe('function coerce', () => {
    it('exists', () => void assert.equal(typeof coerce, 'function'));

    it('returns toss outcome with Error if named function throws', () => {
        const boom = new Error('bad value');
        const wrapped = () => {
            throw boom;
        };
        const actual = coerce(wrapped)();

        assert.equal(actual.pass, boom);
        assert.equal(actual.fail, 'wrapped');
    });

    it('falls back to E.coerce tag if anonymous function throws', () => {
        const boom = new Error('anon failure');
        const wrapped = coerce(() => {
            throw boom;
        });
        const actual = wrapped();

        assert.equal(actual.pass, boom);
        assert.equal(actual.fail.endsWith(`${EC} Problem wrapping into outcome`), true);
    });

    it('catches TypeError with E.coerce tag if target is not callable', () => {
        const wrapped = coerce(null);
        const actual = wrapped();

        assert.equal(Error.isError(actual.pass), true);
        assert.equal(actual.fail.endsWith(`${EC} Problem wrapping into outcome`), true);
    });

    it('wraps returned Error instance into toss outcome', () => {
        const boom = new Error('returned error');
        const wrapped = coerce(() => boom);

        assert.deepEqual(wrapped(), {pass: boom, fail: 'outcome'});
    });

    it('wraps rejected promise into toss outcome with Error', async () => {
        const boom = new Error('async boom');
        const wrapped = coerce(async () => {
            throw boom;
        });
        const actual = await wrapped();

        assert.equal(actual.pass, boom);
        assert.equal(actual.fail, 'outcome');
    });

    each(
        'wraps synchronous return values, multi-arg calls, and existing outcomes',
        [
            [{pass: 'abc', fail: null}, $ => $.trim(), ['  abc  ']],
            [{pass: 5, fail: null}, (a, b) => a + b, [2, 3]],
            [{pass: 0, fail: null}, MT.ident, [0]],
            [{pass: void 1, fail: null}, MT.noop, MT.array],
            [{pass: 'kept', fail: null}, $ => ({pass: $, fail: null}), ['kept']],
            [{pass: null, fail: 'bad'}, $ => ({pass: null, fail: $}), ['bad']],
        ],
        (result, fn, args) => assert.deepEqual(coerce(fn)(...args), result),
    );

    each(
        'wraps resolved promises and async outcomes',
        [
            [{pass: 42, fail: null}, async $ => $ * 2, [21]],
            [{pass: 'async ok', fail: null}, async $ => ({pass: $, fail: null}), ['async ok']],
        ],
        async (result, fn, args) => assert.deepEqual(await coerce(fn)(...args), result),
    );
});
