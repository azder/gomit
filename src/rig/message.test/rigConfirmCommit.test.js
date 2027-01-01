import {nodest} from '#src/nodest.js';
import {rigConfirmCommit} from '#src/rig/message.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: confirmCommit:';

const SY_ABORT = Symbol.for('gomit:abort');

describe('function rigConfirmCommit', () => {
    it('exists', () => void assert.equal(typeof rigConfirmCommit, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigConfirmCommit.impl, 'function'));

    it('returns flop outcome if ask fails', async () => {
        const pass = new Error('stdin closed');
        const actual = await rigConfirmCommit({
            subject: '✨ new: add tests',
            write: noop,
            ask: async () => ({pass, fail: 'io.rig.js ask E.question: stdin closed'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /message\.rig\.js confirmCommit E\.ask: Failed to read confirmation/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns SY_ABORT outcome directly if ask aborts', async () => {
        const actual = await rigConfirmCommit({
            subject: '✨ new: add tests',
            write: noop,
            ask: async () => ({pass: SY_ABORT, fail: null}),
        });

        assert.deepEqual(actual, {pass: SY_ABORT, fail: null});
    });

    it('re-prompts after invalid input until valid confirmation is entered', async () => {
        const replies = ['maybe', '  R  '];
        const write = spy();
        const ask = spy(async () => ({pass: replies.shift(), fail: null}));

        const actual = await rigConfirmCommit({
            subject: '✨ new: add tests',
            body: 'Extra details',
            write: write.mk,
            ask: ask.mk,
        });

        assert.deepEqual(actual, {pass: 'redo', fail: null});
        assert.equal(ask.ut.numCalls, 2);
        assert.deepEqual(
            write.ut.all.opts.map($ => $.what),
            [
                '\nCommit message:\n✨ new: add tests\n\nExtra details\n',
                'Invalid confirmation "maybe", expected y, r, or c.\n',
            ],
        );
    });

    each(
        'fails schema validation on missing dependencies or blank subject',
        [
            [
                {pass: null, fail: `${EA} ask`},
                {write: noop, subject: 'hi'},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {ask: noop, subject: 'hi'},
            ],
            [
                {pass: null, fail: `${EA} subject`},
                {ask: noop, write: noop, subject: '   '},
            ],
        ],
        (result, options) => {
            const actual = rigConfirmCommit(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'resolves confirmation choices across empty, yes, redo, and cancel inputs',
        [
            [{fail: null, pass: 'yes'}, {subject: 'fix bug'}, {reply: '', writes: ['\nCommit message:\nfix bug\n']}],
            [
                {fail: null, pass: 'yes'},
                {subject: 'fix bug'},
                {reply: '  YES  ', writes: ['\nCommit message:\nfix bug\n']},
            ],
            [{fail: null, pass: 'redo'}, {subject: 'fix bug'}, {reply: 'r', writes: ['\nCommit message:\nfix bug\n']}],
            [
                {fail: null, pass: SY_ABORT},
                {subject: 'fix bug'},
                {reply: 'n', writes: ['\nCommit message:\nfix bug\n', 'Aborted.\n']},
            ],
            [
                {fail: null, pass: SY_ABORT},
                {subject: 'fix bug'},
                {reply: 'Cancel', writes: ['\nCommit message:\nfix bug\n', 'Aborted.\n']},
            ],
        ],
        async (expected, options, context) => {
            const write = spy();
            const ask = spy(async () => ({pass: context.reply, fail: null}));

            const actual = await rigConfirmCommit({
                ...options,
                write: write.mk,
                ask: ask.mk,
            });

            assert.deepEqual(actual, expected);
            assert.equal(ask.ut.numCalls, 1);
            assert.deepEqual(ask.ut.fst.opts, {prompt: '\nCommit? [Y]es / [r]edo / [c]ancel: '});
            assert.deepEqual(
                write.ut.all.opts.map($ => $.what),
                context.writes,
            );
        },
    );
});
