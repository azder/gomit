import {nodest} from '#src/nodest.js';
import {rigLoadConfig} from '#src/rig/conf.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: loadConfig:';

const ENV = Object.freeze({
    cwd: '/repo',
    homedir: '/home/user',
    existsSync: Object.freeze(() => false),
    readFileSync: noop,
    readJsonFile: noop,
    join: Object.freeze((...parts) => parts.join('/')),
    normalizeSlot: Object.freeze(({slot}) => ({
        fail: null,
        pass: {enum: null, pattern: /^.{1,72}$/, optional: false, render: '', fallback: '', rawSlot: slot},
    })),
});

describe('function rigLoadConfig', () => {
    it('exists', () => void assert.equal(typeof rigLoadConfig, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigLoadConfig.impl, 'function'));

    it('returns flop outcome if readJsonFile fails', () => {
        const pass = new Error('EACCES');
        const actual = rigLoadConfig({
            ...ENV,
            configPath: '/custom.json',
            readJsonFile: () => ({pass, fail: 'conf.rig.js readJsonFile E.read: Failed to read /custom.json'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /conf\.rig\.js loadConfig E\.load: Failed to load config/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns flop outcome if normalizeSlot fails on any slot', () => {
        const pass = new SyntaxError('Bad regex');
        const actual = rigLoadConfig({
            ...ENV,
            configPath: '/custom.json',
            readJsonFile: () => ({pass: {slots: {subject: '[bad'}}, fail: null}),
            normalizeSlot: () => ({pass, fail: 'conf.rig.js normalizeSlot E.pattern: Invalid slot pattern'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /conf\.rig\.js loadConfig E\.schema: Invalid slot "subject"/);
        assert.equal(actual.stack.length, 2);
    });

    it('falls back to built-in DF_CONFIG without calling readJsonFile if no config file exists', () => {
        const readJsonFile = spy();
        const actual = rigLoadConfig({
            ...ENV,
            overrides: {dryRun: true, verbose: void 1},
            readJsonFile: readJsonFile.mk,
        });

        assert.deepEqual(actual, {
            fail: null,
            pass: {
                dryRun: true,
                verbose: false,
                format: '{{subject}}',
                slots: {
                    subject: {
                        enum: null,
                        pattern: /^.{1,72}$/,
                        optional: false,
                        render: '',
                        fallback: '',
                        rawSlot: '^.{1,72}$',
                    },
                    body: {
                        enum: null,
                        pattern: /^.{1,72}$/,
                        optional: false,
                        render: '',
                        fallback: '',
                        rawSlot: {pattern: '.*', optional: true},
                    },
                },
            },
        });
        assert.equal(readJsonFile.ut.numCalls, 0);
    });

    each(
        'fails schema validation on missing dependencies, bad configPath, or bad overrides',
        [
            [
                {pass: null, fail: `${EA} cwd`},
                {...ENV, cwd: '   '},
            ],
            [
                {pass: null, fail: `${EA} existsSync`},
                {...ENV, existsSync: null},
            ],
            [
                {pass: null, fail: `${EA} configPath: Invalid configPath`},
                {...ENV, configPath: 123},
            ],
            [
                {pass: null, fail: `${EA} overrides: Invalid overrides`},
                {...ENV, overrides: 'bad'},
            ],
        ],
        (result, options) => {
            const actual = rigLoadConfig(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'fails with E.schema if parsed config root, format, or slots are invalid',
        [
            [
                /loadConfig E\.schema: Config root must be a JSON object/,
                {configPath: '/custom.json'},
                {parsedRoot: null},
            ],
            [
                /loadConfig E\.schema: Config "format" must be a non-empty string/,
                {configPath: '/custom.json'},
                {parsedRoot: {format: '   '}},
            ],
            [
                /loadConfig E\.schema: Config "slots" must be a non-empty object/,
                {configPath: '/custom.json'},
                {parsedRoot: {slots: MT.object}},
            ],
        ],
        (result, options, context) => {
            const actual = rigLoadConfig({
                ...ENV,
                ...options,
                readJsonFile: () => ({pass: context.parsedRoot, fail: null}),
            });

            assert.equal(actual.pass, null);
            assert.match(actual.fail, result);
        },
    );

    each(
        'discovers config in priority order, strips # comments, merges overrides, and normalizes slots',
        [
            [
                {
                    fail: null,
                    pass: {
                        dryRun: false,
                        verbose: true,
                        format: '{{tag}}: {{subject}}',
                        slots: {
                            tag: {
                                enum: null,
                                pattern: /^.{1,72}$/,
                                optional: false,
                                render: '',
                                fallback: '',
                                rawSlot: {enum: {0: 'new'}},
                            },
                        },
                    },
                },
                {configPath: '  /explicit/conf.json  ', overrides: {verbose: true}},
                {
                    existing: {'/repo/.gomit.conf.json': true, '/home/user/.gomit.conf.json': true},
                    rawJson: {
                        '#comment': 'ignored',
                        format: '{{tag}}: {{subject}}',
                        slots: {'#slot': 'ignored', tag: {enum: ['new']}},
                    },
                    expectedPath: '/explicit/conf.json',
                },
            ],
            [
                {
                    fail: null,
                    pass: {
                        dryRun: true,
                        verbose: false,
                        format: '{{subject}}',
                        slots: {
                            subject: {
                                enum: null,
                                pattern: /^.{1,72}$/,
                                optional: false,
                                render: '',
                                fallback: '',
                                rawSlot: '^.{1,72}$',
                            },
                        },
                    },
                },
                MT.object,
                {
                    existing: {'/repo/.gomit.conf.json': true, '/home/user/.gomit.conf.json': true},
                    rawJson: {dryRun: true, slots: {subject: '^.{1,72}$'}},
                    expectedPath: '/repo/.gomit.conf.json',
                },
            ],
            [
                {
                    fail: null,
                    pass: {
                        dryRun: false,
                        verbose: true,
                        format: '{{subject}}',
                        slots: {
                            subject: {
                                enum: null,
                                pattern: /^.{1,72}$/,
                                optional: false,
                                render: '',
                                fallback: '',
                                rawSlot: '^.{1,72}$',
                            },
                        },
                    },
                },
                MT.object,
                {
                    existing: {'/home/user/.gomit.conf.json': true},
                    rawJson: {verbose: true, slots: {subject: '^.{1,72}$'}},
                    expectedPath: '/home/user/.gomit.conf.json',
                },
            ],
        ],
        (result, options, context) => {
            const readJsonFile = spy(() => ({pass: context.rawJson, fail: null}));
            const actual = rigLoadConfig({
                ...ENV,
                ...options,
                existsSync: p => Boolean(context.existing[p]),
                readJsonFile: readJsonFile.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(readJsonFile.ut.numCalls, 1);
            assert.equal(readJsonFile.ut.fst.opts.filePath, context.expectedPath);
        },
    );
});
