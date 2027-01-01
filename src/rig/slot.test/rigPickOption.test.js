import {nodest} from '#src/nodest.js';
import {rigPickOption} from '#src/rig/slot.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: pickOption:';

const SY_ABORT = Symbol.for('gomit:abort');
const SY_INVALID = Symbol.for('gomit:invalid');
const SY_SKIP = Symbol.for('gomit:skip');

const MAP_ITEMS = Object.freeze({
    new: Object.freeze({emoji: '✨', desc: 'New feature'}),
    fix: Object.freeze({emoji: '🦋', desc: 'Bug fix'}),
});

const LIST_ITEMS = Object.freeze({
    0: 'util',
    1: 'rig',
});

describe('function rigPickOption', () => {
    it('exists', () => void assert.equal(typeof rigPickOption, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigPickOption.impl, 'function'));

    it('returns flop outcome if ask fails', async () => {
        const pass = new Error('stream closed');
        const actual = await rigPickOption({
            items: MAP_ITEMS,
            write: noop,
            ask: async () => ({pass, fail: 'io.rig.js ask E.question: stream closed'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /slot\.rig\.js pickOption E\.ask: Failed to read option selection/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns SY_ABORT outcome directly if ask aborts', async () => {
        const actual = await rigPickOption({
            items: MAP_ITEMS,
            write: noop,
            ask: async () => ({pass: SY_ABORT, fail: null}),
        });

        assert.deepEqual(actual, {pass: SY_ABORT, fail: null});
    });

    each(
        'fails schema validation on missing dependencies or empty items',
        [
            [
                {pass: null, fail: `${EA} ask`},
                {items: MAP_ITEMS, write: noop},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {items: MAP_ITEMS, ask: noop},
            ],
            [
                {pass: null, fail: `${EA} items: Items must be a non-empty object`},
                {items: MT.object, ask: noop, write: noop},
            ],
        ],
        (result, options) => {
            const actual = rigPickOption(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'prints formatted menu and resolves selection by ordinal, key, value, or optional skip',
        [
            [
                {fail: null, pass: {key: 'new', emoji: '✨', desc: 'New feature'}},
                {items: MAP_ITEMS, optional: false, prefill: '1'},
                {
                    reply: '1',
                    menu: '\n  1) new: ✨ — New feature\n  2) fix: 🦋 — Bug fix\n',
                    prompt: 'Select option: ',
                },
            ],
            [
                {fail: null, pass: {key: 'fix', emoji: '🦋', desc: 'Bug fix'}},
                {items: MAP_ITEMS},
                {
                    reply: '  fix  ',
                    menu: '\n  1) new: ✨ — New feature\n  2) fix: 🦋 — Bug fix\n',
                    prompt: 'Select option: ',
                },
            ],
            [
                {fail: null, pass: {key: '1', value: 'rig'}},
                {items: LIST_ITEMS},
                {
                    reply: 'rig',
                    menu: '\n  1) util\n  2) rig\n',
                    prompt: 'Select option: ',
                },
            ],
            [
                {fail: null, pass: SY_SKIP},
                {items: LIST_ITEMS, optional: true},
                {
                    reply: '   ',
                    menu: '\n  1) util\n  2) rig\n',
                    prompt: 'Select option (Enter to skip): ',
                },
            ],
        ],
        async (expected, options, context) => {
            const write = spy();
            const ask = spy(async () => ({pass: context.reply, fail: null}));

            const actual = await rigPickOption({...options, write: write.mk, ask: ask.mk});

            assert.deepEqual(actual, expected);
            assert.equal(write.ut.numCalls, 1);
            assert.deepEqual(write.ut.fst.opts, {what: context.menu});
            assert.equal(ask.ut.numCalls, 1);
            assert.deepEqual(ask.ut.fst.opts, {
                prompt: context.prompt,
                prefill: String(options.prefill ?? '').trim(),
            });
        },
    );

    each(
        'returns SY_INVALID bail outcome on out-of-range, unknown, or non-optional blank input',
        [
            [
                {pass: SY_INVALID, fail: 'Invalid selection "0", expected 1..2 or option name'},
                {items: MAP_ITEMS},
                {reply: '0'},
            ],
            [
                {pass: SY_INVALID, fail: 'Invalid selection "3", expected 1..2 or option name'},
                {items: LIST_ITEMS},
                {reply: '3'},
            ],
            [
                {pass: SY_INVALID, fail: 'Invalid selection "nope", expected 1..2 or option name'},
                {items: MAP_ITEMS},
                {reply: 'nope'},
            ],
            [
                {pass: SY_INVALID, fail: 'Invalid selection "", expected 1..2 or option name'},
                {items: MAP_ITEMS, optional: false},
                {reply: ''},
            ],
        ],
        async (expected, options, context) => {
            const actual = await rigPickOption({
                ...options,
                write: noop,
                ask: async () => ({pass: context.reply, fail: null}),
            });

            assert.partialDeepStrictEqual(actual, expected);
        },
    );
});
