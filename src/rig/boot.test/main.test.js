import {nodest} from '#src/nodest.js';
import {main} from '#src/rig/boot.rig.js';
import {S_HELP} from '#src/rig/cli.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import UTIL from 'node:util';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: main:';

const ENV = Object.freeze({
    L: Object.freeze({debug: noop, warn: noop, error: noop}),
    argv: MT.array,
    createInterface: noop,
    cwd: '/repo',
    execFileSync: noop,
    existsSync: Object.freeze(() => false),
    exit: noop,
    homedir: '/home/user',
    join: Object.freeze((...parts) => parts.join('/')),
    parseArgs: UTIL.parseArgs,
    readFileSync: noop,
    stdin: Object.freeze({read: noop, on: noop}),
    stdout: Object.freeze({write: noop, end: noop}),
});

describe('function main', () => {
    it('exists', () => void assert.equal(typeof main, 'function'));
    it('implementation exists', () => void assert.equal(typeof main.impl, 'function'));

    it('writes S_HELP and returns pass(true) if --help is passed', async () => {
        const write = spy();
        const execFileSync = spy();
        const actual = await main({
            ...ENV,
            argv: ['--help'],
            stdout: {write: write.mk, end: noop},
            execFileSync: execFileSync.mk,
        });

        assert.deepEqual(actual, {fail: null, pass: true});
        assert.equal(write.ut.numCalls, 1);
        assert.equal(write.ut.fst.opts, S_HELP);
        assert.equal(execFileSync.ut.numCalls, 0);
    });

    it('returns SY_ABORT outcome directly if user cancels or aborts prompt', async () => {
        const execFileSync = spy();
        const actual = await main({
            ...ENV,
            argv: ['add tests'],
            createInterface: () => ({
                question: async () => 'c',
                write: noop,
                close: noop,
            }),
            execFileSync: execFileSync.mk,
        });

        assert.deepEqual(actual, {pass: Symbol.for('gomit:abort'), fail: null});
        assert.equal(execFileSync.ut.numCalls, 0);
    });

    it('calls abort and exits with code 1 if draftMessage fails validation', async () => {
        const error = spy();
        const exit = spy();
        const actual = await main({
            ...ENV,
            argv: ['--no-interactive'],
            L: {debug: noop, warn: noop, error: error.mk},
            exit: exit.mk,
        });

        assert.equal(actual.pass, Symbol.for('gomit:invalid'));
        assert.equal(actual.fail, 'Missing required slot "subject"');
        assert.equal(exit.ut.numCalls, 1);
        assert.equal(exit.ut.fst.opts, 1);
        assert.equal(error.ut.numCalls, 1);
    });

    it('calls abort and exits with code 1 if git commit fails', async () => {
        const boom = new Error('nothing to commit');
        const error = spy();
        const exit = spy();
        const actual = await main({
            ...ENV,
            argv: ['--no-interactive', 'add tests'],
            L: {debug: noop, warn: noop, error: error.mk},
            exit: exit.mk,
            execFileSync: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /commitMessage E\.commit: Git commit failed/);
        assert.equal(exit.ut.numCalls, 1);
        assert.equal(exit.ut.fst.opts, 1);
        assert.equal(error.ut.numCalls, 1);
    });

    each(
        'fails schema validation on missing runtime capabilities',
        [
            [
                {pass: null, fail: `${EA} L`},
                {...ENV, L: null},
            ],
            [
                {pass: null, fail: `${EA} createInterface`},
                {...ENV, createInterface: null},
            ],
            [
                {pass: null, fail: `${EA} execFileSync`},
                {...ENV, execFileSync: null},
            ],
            [
                {pass: null, fail: `${EA} exit`},
                {...ENV, exit: null},
            ],
            [
                {pass: null, fail: `${EA} parseArgs`},
                {...ENV, parseArgs: null},
            ],
            [
                {pass: null, fail: `${EA} stdin`},
                {...ENV, stdin: null},
            ],
            [
                {pass: null, fail: `${EA} stdout`},
                {...ENV, stdout: null},
            ],
        ],
        async (result, options) => {
            const actual = await main(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'executes build, dry-run, and non-interactive commit workflows end-to-end',
        [
            [
                {fail: null, pass: true},
                {argv: ['build', 'add tests']},
                {expectedOut: 'add tests\n', expectedGitCalls: 0, expectedGitArgs: void 1},
            ],
            [
                {fail: null, pass: true},
                {argv: ['--dry-run', '--no-interactive', 'add tests']},
                {
                    expectedOut: '\n[gomit dry run] git commit -m "add tests"\n\nadd tests\n',
                    expectedGitCalls: 0,
                    expectedGitArgs: void 1,
                },
            ],
            [
                {fail: null, pass: true},
                {argv: ['--no-interactive', 'add tests']},
                {
                    expectedOut: '',
                    expectedGitCalls: 1,
                    expectedGitArgs: ['git', ['commit', '-m', 'add tests'], {stdio: 'inherit'}],
                },
            ],
        ],
        async (result, options, context) => {
            const write = spy();
            const execFileSync = spy();
            const actual = await main({
                ...ENV,
                ...options,
                stdout: {write: write.mk, end: noop},
                execFileSync: execFileSync.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(write.ut.all.opts.join(''), context.expectedOut);
            assert.equal(execFileSync.ut.numCalls, context.expectedGitCalls);
            assert.deepEqual(execFileSync.ut.fst.args, context.expectedGitArgs);
        },
    );
});
