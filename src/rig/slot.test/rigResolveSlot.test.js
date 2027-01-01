import {nodest} from '#src/nodest.js';
import {rigResolveSlot} from '#src/rig/slot.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: resolveSlot:';

const SY_ABORT = Symbol.for('gomit:abort');
const SY_INVALID = Symbol.for('gomit:invalid');
const SY_SKIP = Symbol.for('gomit:skip');

const ENUM_SLOT = Object.freeze({
    enum: Object.freeze({new: Object.freeze({emoji: '✨'}), fix: Object.freeze({emoji: '🦋'})}),
    pattern: null,
    optional: false,
    render: '{{emoji}} {{key}}',
    fallback: '',
});

const OPT_ENUM_SLOT = Object.freeze({
    enum: Object.freeze({0: 'util', 1: 'rig'}),
    pattern: null,
    optional: true,
    render: '({{value}})',
    fallback: '(none)',
});

const PATTERN_SLOT = Object.freeze({
    enum: null,
    get pattern() {
        return /^[a-z]+-[0-9]+$/i;
    },
    optional: true,
    render: ' [{{value}}]',
    fallback: '',
});

const REQ_PATTERN_SLOT = Object.freeze({
    enum: null,
    get pattern() {
        return /^.{1,72}$/;
    },
    optional: false,
    render: '',
    fallback: '',
});

describe('function rigResolveSlot', () => {
    it('exists', () => void assert.equal(typeof rigResolveSlot, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigResolveSlot.impl, 'function'));

    it('returns flop outcome if pickOption or ask fails', async () => {
        const pass = new Error('io error');
        const enumFail = await rigResolveSlot({
            ask: noop,
            write: noop,
            interpolate: noop,
            pickOption: async () => ({pass, fail: 'pick fail'}),
            interactive: true,
            name: 'tag',
            slot: ENUM_SLOT,
        });
        const patternFail = await rigResolveSlot({
            ask: async () => ({pass, fail: 'ask fail'}),
            write: noop,
            interpolate: noop,
            pickOption: noop,
            interactive: true,
            name: 'subject',
            slot: REQ_PATTERN_SLOT,
        });

        assert.equal(enumFail.pass, pass);
        assert.match(enumFail.fail, /resolveSlot E\.pick: Failed to pick "tag"/);
        assert.equal(patternFail.pass, pass);
        assert.match(patternFail.fail, /resolveSlot E\.ask: Failed to read "subject"/);
    });

    it('returns SY_ABORT outcome directly if pickOption or ask aborts', async () => {
        const enumAbort = await rigResolveSlot({
            ask: noop,
            write: noop,
            interpolate: noop,
            pickOption: async () => ({pass: SY_ABORT, fail: null}),
            interactive: true,
            name: 'tag',
            slot: ENUM_SLOT,
        });
        const patternAbort = await rigResolveSlot({
            ask: async () => ({pass: SY_ABORT, fail: null}),
            write: noop,
            interpolate: noop,
            pickOption: noop,
            interactive: true,
            name: 'subject',
            slot: REQ_PATTERN_SLOT,
        });

        assert.deepEqual(enumAbort, {pass: SY_ABORT, fail: null});
        assert.deepEqual(patternAbort, {pass: SY_ABORT, fail: null});
    });

    each(
        'fails schema validation on missing dependencies, blank name, or invalid slot',
        [
            [
                {pass: null, fail: `${EA} ask`},
                {write: noop, interpolate: noop, pickOption: noop, name: 'tag', slot: ENUM_SLOT},
            ],
            [
                {pass: null, fail: `${EA} interpolate`},
                {ask: noop, write: noop, pickOption: noop, name: 'tag', slot: ENUM_SLOT},
            ],
            [
                {pass: null, fail: `${EA} pickOption`},
                {ask: noop, write: noop, interpolate: noop, name: 'tag', slot: ENUM_SLOT},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {ask: noop, interpolate: noop, pickOption: noop, name: 'tag', slot: ENUM_SLOT},
            ],
            [
                {pass: null, fail: `${EA} name`},
                {ask: noop, write: noop, interpolate: noop, pickOption: noop, name: '  ', slot: ENUM_SLOT},
            ],
            [
                {pass: null, fail: `${EA} slot: Slot must have a non-empty enum or RegExp pattern`},
                {ask: noop, write: noop, interpolate: noop, pickOption: noop, name: 'tag', slot: {enum: MT.object}},
            ],
        ],
        (result, options) => {
            const actual = rigResolveSlot(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'renders matched enum slots across given, dotted props, interactive menu, and prefill',
        [
            [
                {fail: null, pass: {rendered: '✨ new', answer: '1'}},
                {name: 'tag', slot: ENUM_SLOT, given: 'new', interactive: false},
                {pickResult: null, rendered: '✨ new', expectedPickCalls: 0, expectedSlots: {key: 'new', emoji: '✨'}},
            ],
            [
                {fail: null, pass: {rendered: '🚀 custom', answer: 'custom'}},
                {name: 'tag', slot: ENUM_SLOT, given: 'custom', props: {emoji: '🚀'}, force: true, interactive: false},
                {
                    pickResult: null,
                    rendered: '🚀 custom',
                    expectedPickCalls: 0,
                    expectedSlots: {key: 'custom', value: 'custom', emoji: '🚀'},
                },
            ],
            [
                {fail: null, pass: {rendered: '(0)', answer: ''}},
                {name: 'area', slot: OPT_ENUM_SLOT, props: {value: '0'}, interactive: true},
                {pickResult: null, rendered: '(0)', expectedPickCalls: 0, expectedSlots: {key: '0', value: '0'}},
            ],
            [
                {fail: null, pass: {rendered: '🦋 fix', answer: '2'}},
                {name: 'tag', slot: ENUM_SLOT, prefill: '2', interactive: true},
                {
                    pickResult: {key: 'fix', emoji: '🦋'},
                    rendered: '🦋 fix',
                    expectedPickCalls: 1,
                    expectedSlots: {key: 'fix', emoji: '🦋'},
                },
            ],
        ],
        async (result, options, context) => {
            const pickOption = spy(async () => ({pass: context.pickResult, fail: null}));
            const interpolate = spy(() => ({pass: context.rendered, fail: null}));
            const actual = await rigResolveSlot({
                ...options,
                ask: noop,
                write: noop,
                pickOption: pickOption.mk,
                interpolate: interpolate.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(pickOption.ut.numCalls, context.expectedPickCalls);
            assert.equal(interpolate.ut.numCalls, 1);
            assert.deepEqual(interpolate.ut.fst.opts, {
                template: options.slot.render,
                syntax: void 1,
                slots: context.expectedSlots,
            });
        },
    );

    each(
        'returns fallback verbatim without interpolating if optional enum slot is skipped or omitted',
        [
            [
                {fail: null, pass: {rendered: '(none)', answer: ''}},
                {name: 'area', slot: OPT_ENUM_SLOT, interactive: true},
                {pickResult: SY_SKIP, expectedPickCalls: 1},
            ],
            [
                {fail: null, pass: {rendered: '(none)', answer: ''}},
                {name: 'area', slot: OPT_ENUM_SLOT, interactive: false},
                {pickResult: null, expectedPickCalls: 0},
            ],
        ],
        async (result, options, context) => {
            const pickOption = spy(async () => ({pass: context.pickResult, fail: null}));
            const interpolate = spy();
            const actual = await rigResolveSlot({
                ...options,
                ask: noop,
                write: noop,
                pickOption: pickOption.mk,
                interpolate: interpolate.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(pickOption.ut.numCalls, context.expectedPickCalls);
            assert.equal(interpolate.ut.numCalls, 0);
        },
    );

    each(
        'resolves pattern slots across given, interactive input, prefill, optional skip, and force',
        [
            [
                {fail: null, pass: {rendered: ' [JIRA-7]', answer: 'JIRA-7'}},
                {name: 'ticket', slot: PATTERN_SLOT, given: 'JIRA-7', interactive: false},
                {askReply: null, rendered: ' [JIRA-7]', expectedAskCalls: 0},
            ],
            [
                {fail: null, pass: {rendered: '', answer: ''}},
                {name: 'ticket', slot: PATTERN_SLOT, interactive: true},
                {askReply: '   ', rendered: '', expectedAskCalls: 1},
            ],
            [
                {fail: null, pass: {rendered: 'add tests', answer: 'add tests'}},
                {name: 'subject', slot: REQ_PATTERN_SLOT, prefill: 'add tests', interactive: false},
                {askReply: null, rendered: '', expectedAskCalls: 0},
            ],
            [
                {fail: null, pass: {rendered: ' [bad!]', answer: 'bad!'}},
                {name: 'ticket', slot: PATTERN_SLOT, given: 'bad!', force: true, interactive: false},
                {askReply: null, rendered: ' [bad!]', expectedAskCalls: 0},
            ],
        ],
        async (result, options, context) => {
            const ask = spy(async () => ({pass: context.askReply, fail: null}));
            const interpolate = spy(() => ({pass: context.rendered, fail: null}));
            const actual = await rigResolveSlot({
                ...options,
                ask: ask.mk,
                write: noop,
                pickOption: noop,
                interpolate: interpolate.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(ask.ut.numCalls, context.expectedAskCalls);
        },
    );

    each(
        'returns SY_INVALID bail outcome on bad enum choice, bad pattern match, or missing required slot',
        [
            [
                {pass: SY_INVALID, fail: 'Invalid "tag" choice "unknown", expected 1..2 or one of: new, fix'},
                {name: 'tag', slot: ENUM_SLOT, given: 'unknown', interactive: false},
                {askReply: null},
            ],
            [
                {pass: SY_INVALID, fail: 'Missing required slot "tag"'},
                {name: 'tag', slot: ENUM_SLOT, interactive: false},
                {askReply: null},
            ],
            [
                {pass: SY_INVALID, fail: 'Missing required slot "subject"'},
                {name: 'subject', slot: REQ_PATTERN_SLOT, interactive: false},
                {askReply: null},
            ],
            [
                {pass: SY_INVALID, fail: 'Invalid "ticket" value "nope", must match /^[a-z]+-[0-9]+$/i'},
                {name: 'ticket', slot: PATTERN_SLOT, interactive: true},
                {askReply: 'nope'},
            ],
        ],
        async (result, options, context) => {
            const actual = await rigResolveSlot({
                ...options,
                ask: async () => ({pass: context.askReply, fail: null}),
                write: noop,
                pickOption: noop,
                interpolate: noop,
            });
            assert.partialDeepStrictEqual(actual, result);
        },
    );
});
