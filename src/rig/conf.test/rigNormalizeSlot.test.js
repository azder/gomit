import {nodest} from '#src/nodest.js';
import {rigNormalizeSlot} from '#src/rig/conf.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: normalizeSlot:';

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
            [{pass: null, fail: `${EA} normalizePattern`}, {slot: '^.{1,72}$'}],
            [
                {pass: null, fail: `${EA} slot: Slot enum must be a non-empty object or array`},
                {normalizePattern: noop, slot: {enum: MT.array}},
            ],
            [
                {pass: null, fail: `${EA} slot: Slot enum must be a non-empty object or array`},
                {normalizePattern: noop, slot: {enum: MT.object}},
            ],
            [
                {pass: null, fail: `${EA} slot: Invalid slot pattern`},
                {normalizePattern: noop, slot: MT.object},
            ],
        ],
        (result, options) => {
            const actual = rigNormalizeSlot(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'normalizes enum slot definitions without calling normalizePattern',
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
            ],
        ],
        (expected, options) => {
            const normalizePattern = spy();
            const actual = rigNormalizeSlot({...options, normalizePattern: normalizePattern.mk});

            assert.deepEqual(actual, expected);
            assert.equal(normalizePattern.ut.numCalls, 0);
        },
    );

    each(
        'normalizes pattern slot definitions by delegating to normalizePattern',
        [
            [
                {
                    fail: null,
                    pass: {enum: null, pattern: /^.{1,72}$/, optional: false, render: '', fallback: ''},
                },
                {slot: '^.{1,72}$'},
                {regex: /^.{1,72}$/, expectedPattern: ['^.{1,72}$', '']},
            ],
            [
                {
                    fail: null,
                    pass: {enum: null, pattern: /^[a-z]+$/i, optional: true, render: ' [{{value}}]', fallback: ''},
                },
                {slot: {pattern: ['^[a-z]+$', 'i'], optional: true, render: ' [{{value}}]'}},
                {regex: /^[a-z]+$/i, expectedPattern: ['^[a-z]+$', 'i']},
            ],
        ],
        (expected, options, context) => {
            const normalizePattern = spy(() => ({pass: context.regex, fail: null}));
            const actual = rigNormalizeSlot({...options, normalizePattern: normalizePattern.mk});

            assert.deepEqual(actual, expected);
            assert.equal(normalizePattern.ut.numCalls, 1);
            assert.deepEqual(normalizePattern.ut.fst.opts.pattern, context.expectedPattern);
        },
    );
});
