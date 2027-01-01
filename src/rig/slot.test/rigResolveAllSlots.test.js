import {nodest} from '#src/nodest.js';
import {rigResolveAllSlots} from '#src/rig/slot.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: resolveAllSlots:';

const SY_ABORT = Symbol.for('gomit:abort');

const SLOTS = Object.freeze({
    tag: Object.freeze({
        enum: Object.freeze({new: '✨ new'}),
        pattern: null,
        optional: false,
        render: '',
        fallback: '',
    }),
    area: Object.freeze({
        enum: Object.freeze({rig: 'rig'}),
        pattern: null,
        optional: true,
        render: '({{value}})',
        fallback: '',
    }),
    subject: Object.freeze({
        enum: null,
        get pattern() {
            return /^.{1,72}$/;
        },
        optional: false,
        render: '',
        fallback: '',
    }),
});

describe('function rigResolveAllSlots', () => {
    it('exists', () => void assert.equal(typeof rigResolveAllSlots, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigResolveAllSlots.impl, 'function');
    });

    it('returns flop outcome and stops iteration if resolveSlot fails', async () => {
        const pass = new Error('slot failed');
        const resolveSlot = spy(async ({name}) =>
            'area' === name
                ? {pass, fail: 'slot.rig.js resolveSlot E.pick: Failed'}
                : {pass: {rendered: '✨ new', answer: '1'}, fail: null},
        );

        const actual = await rigResolveAllSlots({
            ask: noop,
            write: noop,
            slots: SLOTS,
            resolveSlot: resolveSlot.mk,
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /slot\.rig\.js resolveAllSlots E\.slot: Failed to resolve slot "area"/);
        assert.equal(actual.stack.length, 2);
        assert.equal(resolveSlot.ut.numCalls, 2);
    });

    it('returns fail outcome if resolveSlot returns empty pass', async () => {
        const actual = await rigResolveAllSlots({
            ask: noop,
            write: noop,
            slots: SLOTS,
            resolveSlot: async () => ({pass: null, fail: null}),
        });

        assert.equal(actual.pass, null);
        assert.match(actual.fail, /slot\.rig\.js resolveAllSlots E\.empty: Empty outcome for slot "tag"/);
    });

    it('returns SY_ABORT outcome directly and halts remaining slots', async () => {
        const resolveSlot = spy(async ({name}) =>
            'area' === name ? {pass: SY_ABORT, fail: null} : {pass: {rendered: '✨ new', answer: '1'}, fail: null},
        );

        const actual = await rigResolveAllSlots({
            ask: noop,
            write: noop,
            slots: SLOTS,
            resolveSlot: resolveSlot.mk,
        });

        assert.deepEqual(actual, {pass: SY_ABORT, fail: null});
        assert.equal(resolveSlot.ut.numCalls, 2);
    });

    each(
        'fails schema validation on missing dependencies or empty slots',
        [
            [
                {pass: null, fail: `${EA} ask`},
                {write: noop, resolveSlot: noop, slots: SLOTS},
            ],
            [
                {pass: null, fail: `${EA} resolveSlot`},
                {ask: noop, write: noop, slots: SLOTS},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {ask: noop, resolveSlot: noop, slots: SLOTS},
            ],
            [
                {pass: null, fail: `${EA} slots`},
                {ask: noop, write: noop, resolveSlot: noop, slots: MT.object},
            ],
        ],
        (result, options) => {
            const actual = rigResolveAllSlots(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'iterates slots in order, forwarding defaults, given values, and dotted slot props',
        [
            [
                {
                    fail: null,
                    pass: {
                        slots: {
                            tag: '✨ new',
                            area: '(rig)',
                            subject: 'add tests',
                        },
                        answers: {tag: '1', area: '1', subject: 'add tests'},
                    },
                },
                {
                    defaults: {tag: '1', subject: 'prev subject'},
                    force: true,
                    given: {area: 'rig', 'tag.emoji': '🚀'},
                    interactive: false,
                },
                {
                    outputs: {
                        tag: {rendered: '✨ new', answer: '1'},
                        area: {rendered: '(rig)', answer: '1'},
                        subject: {rendered: 'add tests', answer: 'add tests'},
                    },
                    expectedCalls: [
                        {
                            ask: noop,
                            force: true,
                            given: null,
                            interactive: false,
                            name: 'tag',
                            prefill: '1',
                            props: {emoji: '🚀'},
                            slot: SLOTS.tag,
                            write: noop,
                        },
                        {
                            ask: noop,
                            force: true,
                            given: 'rig',
                            interactive: false,
                            name: 'area',
                            prefill: '',
                            props: {},
                            slot: SLOTS.area,
                            write: noop,
                        },
                        {
                            ask: noop,
                            force: true,
                            given: null,
                            interactive: false,
                            name: 'subject',
                            prefill: 'prev subject',
                            props: {},
                            slot: SLOTS.subject,
                            write: noop,
                        },
                    ],
                },
            ],
        ],
        async (expected, options, context) => {
            const resolveSlot = spy(async ({name}) => ({
                pass: context.outputs[name],
                fail: null,
            }));

            const actual = await rigResolveAllSlots({
                ...options,
                slots: SLOTS,
                ask: noop,
                write: noop,
                resolveSlot: resolveSlot.mk,
            });

            assert.deepEqual(actual, expected);
            assert.equal(resolveSlot.ut.numCalls, 3);
            assert.deepEqual(resolveSlot.ut.all.opts, context.expectedCalls);
        },
    );
});
