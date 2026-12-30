import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigAsk} from '#src/rig/io.rig.js';

const {noop, each} = nodest();

const SY_ABORT = Symbol.for('gomit:abort');
const E_ARGS = 'define.util.js define E.args: ask:';

const stdin = Object.freeze({read: noop, on: noop});

describe('function rigAsk', () => {
    it('exists', () => void assert.equal(typeof rigAsk, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigAsk.impl, 'function'));

    it('returns toss outcome with Error if createInterface throws', async () => {
        const boom = new Error('tty unavailable');
        const stdout = {write: noop, end: noop};
        const actual = await rigAsk({
            stdin,
            stdout,
            createInterface: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js ask E\.io: tty unavailable/);
    });

    it('returns toss outcome with Error and closes rl if question rejects with non-abort error', async () => {
        const boom = new Error('stream closed');
        const seen = [];
        const stdout = {write: noop, end: noop};
        const actual = await rigAsk({
            stdin,
            stdout,
            prompt: 'Subject: ',
            createInterface: () => ({
                question: async () => {
                    throw boom;
                },
                write: noop,
                close: () => seen.push('closed'),
            }),
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js ask E\.question: stream closed/);
        assert.deepEqual(seen, ['closed']);
    });

    each(
        'fails schema validation on missing createInterface, stdin, or stdout',
        [
            [
                {pass: null, fail: `${E_ARGS} createInterface`},
                {stdin, stdout: {write: noop, end: noop}},
            ],
            [
                {pass: null, fail: `${E_ARGS} stdin`},
                {createInterface: noop, stdin: null, stdout: {write: noop, end: noop}},
            ],
            [
                {pass: null, fail: `${E_ARGS} stdout`},
                {createInterface: noop, stdin, stdout: null},
            ],
        ],
        (expected, options) => assert.deepEqual(rigAsk(options), expected),
    );

    each(
        'writes newline and returns SY_ABORT if question rejects with AbortError',
        [
            [{fail: null, pass: SY_ABORT}, Object.assign(new Error('aborted'), {code: 'ABORT_ERR'})],
            [{fail: null, pass: SY_ABORT}, Object.assign(new Error('aborted'), {name: 'AbortError'})],
        ],
        async (expected, err) => {
            const out = [];
            const stdout = {write: $ => Boolean(out.push($)), end: noop};
            const actual = await rigAsk({
                stdin,
                stdout,
                prompt: 'Enter: ',
                createInterface: () => ({
                    question: async () => {
                        throw err;
                    },
                    write: noop,
                    close: noop,
                }),
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(out, ['\n']);
        },
    );

    each(
        'resolves user input and prefills readline buffer when provided',
        [
            [{fail: null, pass: 'typed answer'}, {prompt: 'Enter: '}],
            [
                {fail: null, pass: 'edited'},
                {prompt: 'Subject: ', prefill: 'initial'},
            ],
        ],
        async (expected, options) => {
            const seen = {prompts: [], prefills: [], closed: false};
            const stdout = {write: noop, end: noop};

            const actual = await rigAsk({
                ...options,
                stdin,
                stdout,
                createInterface: () => ({
                    question: async prompt => {
                        seen.prompts.push(prompt);
                        return expected.pass;
                    },
                    write: $ => seen.prefills.push($),
                    close: () => {
                        seen.closed = true;
                    },
                }),
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(seen.prompts, [options.prompt]);
            assert.deepEqual(seen.prefills, options.prefill ? [options.prefill] : []);
            assert.equal(seen.closed, true);
        },
    );
});
