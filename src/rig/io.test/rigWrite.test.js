import {nodest} from '#src/nodest.js';
import {rigWrite} from '#src/rig/io.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: write:';

describe('function rigWrite', () => {
    it('exists', () => void assert.equal(typeof rigWrite, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigWrite.impl, 'function');
    });

    it('fails schema validation if stdout is not writable', () => {
        const actual = rigWrite({stdout: null, what: 'hi'});
        assert.equal(actual.pass, null);
        assert.equal(actual.fail.endsWith(`${EA} stdout`), true);
    });

    each(
        'writes coerced string to stdout and returns pass outcome',
        [
            ['hello\n', {what: 'hello\n'}],
            ['42', {what: 42}],
            ['', {what: null}],
            ['', {}],
        ],
        (result, options) => {
            const write = spy(() => true);
            const stdout = {write: write.mk, end: noop};
            const actual = rigWrite({stdout, ...options});

            assert.deepEqual(actual, {pass: true, fail: null});
            assert.equal(write.ut.numCalls, 1);
            assert.equal(write.ut.all.opts.join(''), result);
        },
    );
});
