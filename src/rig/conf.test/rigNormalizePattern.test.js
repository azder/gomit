import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigNormalizePattern} from '#src/rig/conf.rig.js';

const {each} = nodest();

const P = $ => ({pass: $, fail: null});

const E_ARGS = 'define.util.js define E.args: normalizePattern: pattern:';
const F_SRC = Object.freeze({pass: null, fail: `${E_ARGS} Pattern source must be a non-empty string`});
const F_TYPE = Object.freeze({
    pass: null,
    fail: `${E_ARGS} Pattern must be a non-empty string or [source, flags] tuple`,
});
const F_FLAGS = Object.freeze({pass: null, fail: `${E_ARGS} Pattern flags must be a string`});

describe('function rigNormalizePattern', () => {
    it('exists', () => void assert.equal('function', typeof rigNormalizePattern));
    it('implementation exists', () => void assert.equal('function', typeof rigNormalizePattern.impl));

    it('returns toss outcome if regex syntax is invalid', () => {
        const res = rigNormalizePattern({pattern: '[unclosed'});
        assert.equal(Error.isError(res.pass), true);
        assert.match(res.fail, /normalizePattern E\.pattern: Invalid regex:/);
    });

    it('returns toss outcome if regex flags are invalid', () => {
        const res = rigNormalizePattern({pattern: ['^[a-z]+$', 'z']});
        assert.equal(Error.isError(res.pass), true);
        assert.match(res.fail, /normalizePattern E\.pattern: Invalid regex:/);
    });

    each(
        [
            // result, options
            [P(/^.{1,72}$/), {pattern: '^.{1,72}$'}],
            [P(/^[a-z]+$/), {pattern: ['^[a-z]+$']}],
            [P(/^[a-z]+$/), {pattern: ['^[a-z]+$', null]}],
            [P(/^[a-z]+$/), {pattern: ['^[a-z]+$', void 1]}],
            [P(/^[a-z]+-[0-9]+$/iu), {pattern: ['^[a-z]+-[0-9]+$', 'iu']}],

            [F_SRC, {pattern: []}],
            [F_SRC, {pattern: ['']}],
            [F_SRC, {pattern: ['   ']}],
            [F_SRC, {pattern: [123]}],

            [F_TYPE, {pattern: ''}],
            [F_TYPE, {pattern: '   '}],
            [F_TYPE, {pattern: null}],
            [F_TYPE, {pattern: void 1}],
            [F_TYPE, {pattern: 123}],
            [F_TYPE, {pattern: {}}],

            [F_FLAGS, {pattern: ['^[a-z]+$', '']}],
            [F_FLAGS, {pattern: ['^[a-z]+$', '   ']}],
            [F_FLAGS, {pattern: ['^[a-z]+$', 123]}],
            [F_FLAGS, {pattern: ['^[a-z]+$', {}]}],
        ],
        (result, options) => assert.deepEqual(rigNormalizePattern(options), result),
    );
});
