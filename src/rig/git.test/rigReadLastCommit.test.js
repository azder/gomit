import {nodest} from '#src/nodest.js';
import {rigReadLastCommit} from '#src/rig/git.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: readLastCommit:';

const CONFIG = Object.freeze({
    format: '{{tag}}{{area}}: {{subject}}',
    slots: Object.freeze({
        tag: Object.freeze({
            enum: Object.freeze({
                new: Object.freeze({emoji: '✨', desc: 'New'}),
                fix: Object.freeze({emoji: '🦋', desc: 'Fix'}),
            }),
            pattern: null,
            optional: false,
            render: '{{emoji}} {{key}}',
            fallback: '',
        }),
        area: Object.freeze({
            enum: Object.freeze({0: 'util', 1: 'rig'}),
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
        body: Object.freeze({
            enum: null,
            get pattern() {
                return /.*/su;
            },
            optional: true,
            render: '',
            fallback: '',
        }),
    }),
});

describe('function rigReadLastCommit', () => {
    it('exists', () => void assert.equal(typeof rigReadLastCommit, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigReadLastCommit.impl, 'function');
    });

    it('returns flop outcome if git log attempt fails', () => {
        const pass = new Error('fatal: your current branch does not have any commits yet');
        const actual = rigReadLastCommit({
            config: CONFIG,
            interpolate: noop,
            attempt: () => ({
                pass,
                fail: 'io.rig.js attempt E.attempt: git log failed',
            }),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /git\.rig\.js readLastCommit E\.read: Failed to read previous commit/);
        assert.equal(actual.stack.length, 2);
    });

    each(
        'fails schema validation on missing dependencies or invalid config/syntax',
        [
            [
                {pass: null, fail: `${EA} attempt`},
                {config: CONFIG, interpolate: noop},
            ],
            [
                {pass: null, fail: `${EA} interpolate`},
                {config: CONFIG, attempt: noop},
            ],
            [
                {
                    pass: null,
                    fail: `${EA} config: Config must be a non-empty object`,
                },
                {attempt: noop, interpolate: noop},
            ],
            [
                {
                    pass: null,
                    fail: `${EA} syntax: Syntax must be a RegExp, got bad`,
                },
                {config: CONFIG, attempt: noop, interpolate: noop, syntax: 'bad'},
            ],
        ],
        (result, options) => {
            const actual = rigReadLastCommit(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'parses HEAD subject/body and reconstructs matching slot defaults',
        [
            [
                {
                    fail: null,
                    pass: {
                        head: '✨ new(rig): add tests',
                        body: 'Detailed notes',
                        slots: {
                            tag: '1',
                            area: '2',
                            subject: 'add tests',
                            body: 'Detailed notes',
                        },
                    },
                },
                {},
                '✨ new(rig): add tests\0Detailed notes\n',
            ],
            [
                {
                    fail: null,
                    pass: {
                        head: '🦋 fix: handle empty body',
                        body: '',
                        slots: {tag: '2', subject: 'handle empty body'},
                    },
                },
                {},
                '🦋 fix: handle empty body\0\n',
            ],
            [
                {
                    fail: null,
                    pass: {
                        head: 'unmatched legacy commit subject',
                        body: 'Extra paragraph',
                        slots: {body: 'Extra paragraph'},
                    },
                },
                {},
                'unmatched legacy commit subject\0Extra paragraph\n',
            ],
        ],
        (expected, options, rawLog) => {
            const rendered = Object.freeze({
                new: '✨ new',
                fix: '🦋 fix',
                util: '(util)',
                rig: '(rig)',
            });
            const interpolate = ({slots}) => ({
                fail: null,
                pass: rendered[slots.key] ?? rendered[slots.value] ?? '',
            });
            const attempt = spy(() => ({pass: rawLog, fail: null}));

            const actual = rigReadLastCommit({
                ...options,
                config: CONFIG,
                attempt: attempt.mk,
                interpolate,
            });

            assert.deepEqual(actual, expected);
            assert.equal(attempt.ut.numCalls, 1);
            assert.deepEqual(attempt.ut.fst.opts, {
                cmd: 'git',
                args: ['log', '-1', '--format=%s%x00%b'],
                encoding: 'utf8',
            });
        },
    );
});
