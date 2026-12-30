import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigNormalizeSlot} from '#src/rig/conf.rig.js';

const {noop, each} = nodest();

const E_ARGS = 'define.util.js define E.args: normalizeSlot:';

describe('function rigNormalizeSlot', () => {
    it('exists', () => void assert.equal(typeof rigNormalizeSlot, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigNormalizeSlot.impl, 'function'));

    it('returns flop outcome if normalizePattern fails', () => {
        const boom = new SyntaxError('Invalid group');
        const actual = rigNormalizeSlot({
            slot: {pattern: '[unclosed'},
            normalizePattern: () => ({pass: boom, fail: 'conf.rig.js normalizePattern E.pattern: Invalid regex'}),
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /conf\.rig\.js normalizeSlot E\.pattern: Invalid slot pattern/);
        assert.equal(actual.stack.length, 2);
    });

    each(
        'fails schema validation on invalid slot shapes or missing normalizePattern',
        [
            [{pass: null, fail: `${E_ARGS} normalizePattern`}, {slot: '^.{1,72}$'}],
            [
                {pass: null, fail: `${E_ARGS} slot: Slot enum must be a non-empty object or array`},
                {normalizePattern: noop, slot: {enum: []}},
            ],
            [
                {pass: null, fail: `${E_ARGS} slot: Slot enum must be a non-empty object or array`},
                {normalizePattern: noop, slot: {enum: {}}},
            ],
            [
                {pass: null, fail: `${E_ARGS} slot: Invalid slot pattern`},
                {normalizePattern: noop, slot: {}},
            ],
        ],
        (expected, options) => assert.deepEqual(rigNormalizeSlot(options), expected),
    );

    each(
        'normalizes enum and pattern slot definitions into canonical slot objects',
        [
            [
                {
                    fail: null,
                    pass: {
                        enum: {0: 'ui', 1: 'api'},
                        pattern: null,
                        optional: true,
                        render: '({{value}})',
                        fallback: '',
                    },
                },
                {slot: {enum: {0: 'ui', 1: 'api'}, optional: true, render: '({{value}})'}},
                null,
            ],
            [
                {
                    fail: null,
                    pass: {
                        enum: {new: {emoji: '✨'}},
                        pattern: null,
                        optional: false,
                        render: '{{emoji}} {{key}}',
                        fallback: 'none',
                    },
                },
                {slot: {enum: {new: {emoji: '✨'}}, render: '{{emoji}} {{key}}', fallback: 'none'}},
                null,
            ],
            [
                {
                    fail: null,
                    pass: {enum: null, pattern: /^.{1,72}$/, optional: false, render: '', fallback: ''},
                },
                {slot: '^.{1,72}$'},
                /^.{1,72}$/,
            ],
            [
                {
                    fail: null,
                    pass: {enum: null, pattern: /^[a-z]+$/i, optional: true, render: ' [{{value}}]', fallback: ''},
                },
                {slot: {pattern: ['^[a-z]+$', 'i'], optional: true, render: ' [{{value}}]'}},
                /^[a-z]+$/i,
            ],
        ],
        (expected, options, regex) => {
            const seen = [];
            const actual = rigNormalizeSlot({
                ...options,
                normalizePattern: $ => {
                    seen.push($.pattern);
                    return {pass: regex, fail: null};
                },
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(seen, regex ? Array.of([regex.source, regex.flags]) : []);
        },
    );
});
