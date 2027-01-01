import {nodest} from '#src/nodest.js';
import {rigNormalizePattern} from '#src/rig/conf.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {each, MT} = nodest();

const EA = 'define.util.js define E.args: normalizePattern: pattern:';

const F_SRC = Object.freeze({pass: null, fail: `${EA} Pattern source must be a non-empty string`});
const F_FLAGS = Object.freeze({pass: null, fail: `${EA} Pattern flags must be a string`});
const F_TYPE = Object.freeze({
    pass: null,
    fail: `${EA} Pattern must be a non-empty string or [source, flags] tuple`,
});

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
        'normalizes valid string and tuple patterns into RegExp instances',
        [
            [{fail: null, pass: /^.{1,72}$/}, {pattern: '^.{1,72}$'}],
            [{fail: null, pass: /^[a-z]+$/}, {pattern: ['^[a-z]+$']}],
            [{fail: null, pass: /^[a-z]+$/}, {pattern: ['^[a-z]+$', null]}],
            [{fail: null, pass: /^[a-z]+$/}, {pattern: ['^[a-z]+$', void 1]}],
            [{fail: null, pass: /^[a-z]+$/}, {pattern: ['^[a-z]+$', '']}],
            [{fail: null, pass: /^[a-z]+$/}, {pattern: ['^[a-z]+$', '   ']}],
            [{fail: null, pass: /^[a-z]+-[0-9]+$/iu}, {pattern: ['^[a-z]+-[0-9]+$', 'iu']}],
        ],
        (result, options) => assert.deepEqual(rigNormalizePattern(options), result),
    );

    each(
        'fails schema validation on invalid pattern source, type, or flags',
        [
            [F_SRC, {pattern: MT.array}],
            [F_SRC, {pattern: ['']}],
            [F_SRC, {pattern: ['   ']}],
            [F_SRC, {pattern: [123]}],

            [F_TYPE, {pattern: ''}],
            [F_TYPE, {pattern: '   '}],
            [F_TYPE, {pattern: null}],
            [F_TYPE, {pattern: void 1}],
            [F_TYPE, {pattern: 123}],
            [F_TYPE, {pattern: MT.object}],

            [F_FLAGS, {pattern: ['^[a-z]+$', 123]}],
            [F_FLAGS, {pattern: ['^[a-z]+$', MT.object]}],
        ],
        (result, options) => {
            const actual = rigNormalizePattern(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );
});
