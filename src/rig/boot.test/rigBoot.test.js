import {nodest} from '#src/nodest.js';
import {rigBoot} from '#src/rig/boot.rig.js';
import {S_HELP} from '#src/rig/cli.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: boot:';

const CONFIG = Object.freeze({
    dryRun: false,
    verbose: false,
    format: '{{subject}}',
    slots: Object.freeze({
        subject: Object.freeze({
            enum: null,
            get pattern() {
                return /^.{1,72}$/;
            },
            optional: false,
            render: '',
            fallback: '',
        }),
    }),
});

const ENV = Object.freeze({
    abort: Object.freeze($ => $.outcome),
    argv: MT.array,
    loadConfig: Object.freeze(() => ({fail: null, pass: CONFIG})),
    parseArgs: Object.freeze(() => ({values: MT.object, positionals: MT.array})),
    readLastCommit: Object.freeze(() => ({fail: null, pass: null})),
    write: noop,
});

describe('function rigBoot', () => {
    it('exists', () => void assert.equal(typeof rigBoot, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigBoot.impl, 'function'));

    it('calls abort and returns flop outcome if rigCli fails', () => {
        const abort = spy($ => $.outcome);
        const actual = rigBoot({
            ...ENV,
            argv: ['--unknown'],
            parseArgs: () => {
                throw Object.assign(new Error("Unknown option '--unknown'"), {
                    code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION',
                });
            },
            abort: abort.mk,
        });

        assert.equal(abort.ut.numCalls, 1);
        assert.equal(abort.ut.fst.opts.verbose, false);
        assert.equal(actual.pass, Symbol.for('gomit:invalid'));
        assert.equal(actual.fail, "Unknown option '--unknown'");
        assert.match(actual.stack[0], /boot\.rig\.js boot E\.cli: Failed to parse CLI arguments/);
        assert.equal(actual.stack.length, 2);
    });

    it('writes S_HELP and returns { help: true } if --help is passed', () => {
        const write = spy();
        const loadConfig = spy();
        const actual = rigBoot({
            ...ENV,
            argv: ['--help'],
            parseArgs: () => ({values: {help: true}, positionals: MT.array}),
            write: write.mk,
            loadConfig: loadConfig.mk,
        });

        assert.deepEqual(actual, {fail: null, pass: {help: true}});
        assert.equal(write.ut.numCalls, 1);
        assert.deepEqual(write.ut.fst.opts, {what: S_HELP});
        assert.equal(loadConfig.ut.numCalls, 0);
    });

    it('calls abort with CLI -v verbosity if loadConfig fails', () => {
        const pass = new Error('ENOENT');
        const abort = spy($ => $.outcome);
        const actual = rigBoot({
            ...ENV,
            argv: ['-v'],
            loadConfig: () => ({pass, fail: 'conf.rig.js loadConfig E.load: Failed to load config'}),
            abort: abort.mk,
        });

        assert.equal(actual.pass, pass);
        assert.equal(abort.ut.numCalls, 1);
        assert.equal(abort.ut.fst.opts.verbose, true);
        assert.match(actual.fail, /boot\.rig\.js boot E\.config: Failed to load config/);
        assert.equal(actual.stack.length, 2);
    });

    it('calls abort if amend is active and readLastCommit fails', () => {
        const pass = new Error('no commits');
        const abort = spy($ => $.outcome);
        const actual = rigBoot({
            ...ENV,
            parseArgs: () => ({values: MT.object, positionals: ['amend']}),
            readLastCommit: () => ({pass, fail: 'git.rig.js readLastCommit E.read: Failed'}),
            abort: abort.mk,
        });

        assert.equal(actual.pass, pass);
        assert.equal(abort.ut.numCalls, 1);
        assert.match(actual.fail, /boot\.rig\.js boot E\.amend: Failed to read previous commit/);
        assert.equal(actual.stack.length, 2);
    });

    it('writes previous commit preview and sets prev if amend finds HEAD', async () => {
        const prev = {
            head: 'fix bug',
            body: 'Extra details',
            slots: {subject: 'fix bug', body: 'Extra details'},
        };
        const write = spy();
        const actual = await rigBoot({
            ...ENV,
            parseArgs: () => ({values: MT.object, positionals: ['amend']}),
            readLastCommit: () => ({fail: null, pass: prev}),
            write: write.mk,
        });

        assert.equal(actual.fail, null);
        assert.deepEqual(actual.pass.prev, prev);
        assert.equal(write.ut.numCalls, 1);
        assert.deepEqual(write.ut.fst.opts, {
            what: '\nPrevious commit:\nfix bug\n\nExtra details\n',
        });
    });

    each(
        'fails schema validation on missing dependencies',
        [
            [
                {pass: null, fail: `${EA} abort`},
                {...ENV, abort: null},
            ],
            [
                {pass: null, fail: `${EA} loadConfig`},
                {...ENV, loadConfig: null},
            ],
            [
                {pass: null, fail: `${EA} parseArgs`},
                {...ENV, parseArgs: null},
            ],
            [
                {pass: null, fail: `${EA} readLastCommit`},
                {...ENV, readLastCommit: null},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {...ENV, write: null},
            ],
        ],
        (result, options) => {
            const actual = rigBoot(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'boots config, overrides, and optional amend state into pass outcome',
        [
            [
                {
                    fail: null,
                    pass: {
                        help: false,
                        config: CONFIG,
                        overrides: {
                            amend: false,
                            build: false,
                            cliArgs: ['fix bug'],
                            config: 'custom.json',
                            dryRun: true,
                            force: false,
                            help: false,
                            interactive: true,
                            slots: {tag: 'fix'},
                            verbose: false,
                            yes: true,
                        },
                        prev: null,
                    },
                },
                {
                    parseArgs: () => ({
                        values: {
                            config: 'custom.json',
                            'dry-run': true,
                            slot: ['tag=fix'],
                            verbose: false,
                            yes: true,
                        },
                        positionals: ['fix bug'],
                    }),
                },
                {expectedReadLastCommitCalls: 0},
            ],
            [
                {
                    fail: null,
                    pass: {
                        help: false,
                        config: CONFIG,
                        overrides: {
                            amend: true,
                            build: false,
                            cliArgs: MT.array,
                            config: null,
                            dryRun: void 1,
                            force: false,
                            help: false,
                            interactive: true,
                            slots: MT.object,
                            verbose: void 1,
                            yes: false,
                        },
                        prev: null,
                    },
                },
                {
                    parseArgs: () => ({values: MT.object, positionals: ['amend']}),
                },
                {expectedReadLastCommitCalls: 1},
            ],
        ],
        (result, options, context) => {
            const loadConfig = spy(() => ({fail: null, pass: CONFIG}));
            const readLastCommit = spy(() => ({fail: null, pass: null}));

            const actual = rigBoot({
                ...ENV,
                ...options,
                loadConfig: loadConfig.mk,
                readLastCommit: readLastCommit.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(loadConfig.ut.numCalls, 1);
            assert.equal(readLastCommit.ut.numCalls, context.expectedReadLastCommitCalls);
        },
    );
});
