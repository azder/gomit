import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigWrite} from '#src/rig/io.rig.js';

const {noop, each} = nodest();

describe('function rigWrite', () => {
    it('exists', () => void assert.equal(typeof rigWrite, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigWrite.impl, 'function'));

    it('fails schema validation if stdout is not writable', () => {
        const actual = rigWrite({stdout: null, what: 'hi'});
        assert.deepEqual(actual, {pass: null, fail: 'define.util.js define E.args: write: stdout'});
    });

    each(
        'writes coerced string to stdout and returns pass outcome',
        [
            ['hello\n', {what: 'hello\n'}],
            ['42', {what: 42}],
            ['', {what: null}],
            ['', {}],
        ],
        (expected, options) => {
            const chunks = [];
            const stdout = {write: $ => Boolean(chunks.push($)), end: noop};
            const actual = rigWrite({stdout, ...options});

            assert.deepEqual(actual, {pass: true, fail: null});
            assert.equal(chunks.join(''), expected);
        },
    );
});
