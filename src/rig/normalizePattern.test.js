import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {inspect} from 'node:util';
import {normalizePattern} from './conf.rig.js';

const noop = () => void 1;
const L = Object.freeze({debug: noop, warn: noop, error: noop});

const P = $ => ({pass: $, fail: null});

const E_ARGS = 'define.util.js define E.args: normalizePattern: pattern:';
const F_SRC = Object.freeze({pass: null, fail: `${E_ARGS} Pattern source must be a non-empty string`});
const F_TYPE = Object.freeze({
    pass: null,
    fail: `${E_ARGS} Pattern must be a non-empty string or [source, flags] tuple`,
});
const F_FLAGS = Object.freeze({pass: null, fail: `${E_ARGS} Pattern flags must be a string`});

const each = (...$$) => {
    const test = $$.pop();
    const cases = $$.pop();
    const options = $$.pop() ?? {};

    const f = $ => ('string' === typeof $ ? $ : inspect($, {depth: null, breakLength: Infinity}));

    const width = String(cases.length).length;
    const tag = String(options?.tag ?? '').trim();

    for (const [i, row] of cases.entries()) {
        const [result, ...args] = row;
        const order = String(i + 1).padStart(width, '0');
        const name = [order + ': ', tag && tag + ' ', f(result), ' <- ', f(args)].join('');

        it(name, options, () => test(...row));
    }
};

describe('function normalizePattern', () => {
    it('exists', () => void assert.equal('function', typeof normalizePattern));
    it('implementation exists', () => void assert.equal('function', typeof normalizePattern.impl));

    each(
        [
            // result, options
            [P(/^.{1,72}$/), {L, pattern: '^.{1,72}$'}],
            [P(/^[a-z]+$/), {L, pattern: ['^[a-z]+$']}],
            [P(/^[a-z]+$/), {L, pattern: ['^[a-z]+$', null]}],
            [P(/^[a-z]+$/), {L, pattern: ['^[a-z]+$', void 1]}],
            [P(/^[a-z]+-[0-9]+$/iu), {L, pattern: ['^[a-z]+-[0-9]+$', 'iu']}],

            [F_SRC, {L, pattern: []}],
            [F_SRC, {L, pattern: ['']}],
            [F_SRC, {L, pattern: ['   ']}],
            [F_SRC, {L, pattern: [123]}],

            [F_TYPE, {L, pattern: ''}],
            [F_TYPE, {L, pattern: '   '}],
            [F_TYPE, {L, pattern: null}],
            [F_TYPE, {L, pattern: void 1}],
            [F_TYPE, {L, pattern: 123}],
            [F_TYPE, {L, pattern: {}}],

            [F_FLAGS, {L, pattern: ['^[a-z]+$', '']}],
            [F_FLAGS, {L, pattern: ['^[a-z]+$', '   ']}],
            [F_FLAGS, {L, pattern: ['^[a-z]+$', 123]}],
            [F_FLAGS, {L, pattern: ['^[a-z]+$', {}]}],
        ],
        (result, options) => assert.deepEqual(normalizePattern(options), result),
    );
});
