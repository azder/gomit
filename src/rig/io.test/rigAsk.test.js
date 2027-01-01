import {nodest} from '#src/nodest.js';
import {rigAsk} from '#src/rig/io.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: ask:';

const SY_ABORT = Symbol.for('gomit:abort');
const STDIN = Object.freeze({read: noop, on: noop});

describe('function rigAsk', () => {
    it('exists', () => void assert.equal(typeof rigAsk, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigAsk.impl, 'function'));

    it('returns toss outcome with Error if createInterface throws', async () => {
        const boom = new Error('tty unavailable');
        const actual = await rigAsk({
            stdin: STDIN,
            stdout: {write: noop, end: noop},
            createInterface: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js ask E\.io: tty unavailable/);
    });

    it('returns toss outcome with Error and closes rl if question rejects with non-abort error', async () => {
        const boom = new Error('stream closed');
        const close = spy();
        const actual = await rigAsk({
            stdin: STDIN,
            stdout: {write: noop, end: noop},
            prompt: 'Subject: ',
            createInterface: () => ({
                question: async () => {
                    throw boom;
                },
                write: noop,
                close: close.mk,
            }),
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js ask E\.question: stream closed/);
        assert.equal(close.ut.numCalls, 1);
    });

    each(
        'fails schema validation on missing createInterface, stdin, or stdout',
        [
            [
                {pass: null, fail: `${EA} createInterface`},
                {stdin: STDIN, stdout: {write: noop, end: noop}},
            ],
            [
                {pass: null, fail: `${EA} stdin`},
                {createInterface: noop, stdin: null, stdout: {write: noop, end: noop}},
            ],
            [
                {pass: null, fail: `${EA} stdout`},
                {createInterface: noop, stdin: STDIN, stdout: null},
            ],
        ],
        (result, options) => {
            const actual = rigAsk(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'writes newline and returns SY_ABORT if question rejects with AbortError',
        [
            [
                {fail: null, pass: SY_ABORT},
                {prompt: 'Enter: '},
                {err: Object.assign(new Error('aborted'), {code: 'ABORT_ERR'})},
            ],
            [
                {fail: null, pass: SY_ABORT},
                {prompt: 'Enter: '},
                {err: Object.assign(new Error('aborted'), {name: 'AbortError'})},
            ],
        ],
        async (expected, options, context) => {
            const write = spy();
            const close = spy();
            const actual = await rigAsk({
                ...options,
                stdin: STDIN,
                stdout: {write: write.mk, end: noop},
                createInterface: () => ({
                    question: async () => {
                        throw context.err;
                    },
                    write: noop,
                    close: close.mk,
                }),
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(write.ut.all.opts, ['\n']);
            assert.equal(close.ut.numCalls, 1);
        },
    );

    each(
        'resolves user input and prefills readline buffer when provided',
        [
            [{fail: null, pass: 'typed answer'}, {prompt: 'Enter: '}, {prefills: MT.array}],
            [{fail: null, pass: 'edited'}, {prompt: 'Subject: ', prefill: 'initial'}, {prefills: ['initial']}],
        ],
        async (expected, options, context) => {
            const question = spy(async () => expected.pass);
            const write = spy();
            const close = spy();

            const actual = await rigAsk({
                ...options,
                stdin: STDIN,
                stdout: {write: noop, end: noop},
                createInterface: () => ({
                    question: question.mk,
                    write: write.mk,
                    close: close.mk,
                }),
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(question.ut.all.opts, [options.prompt]);
            assert.deepEqual(write.ut.all.opts, context.prefills);
            assert.equal(close.ut.numCalls, 1);
        },
    );
});
