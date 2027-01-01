import {nodest} from '#src/nodest.js';
import {rigBuildMessage} from '#src/rig/message.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: buildMessage:';

const SY_ABORT = Symbol.for('gomit:abort');

const CONFIG = Object.freeze({
    format: '{{tag}}{{area}}: {{subject}}',
    slots: Object.freeze({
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
    }),
});

describe('function rigBuildMessage', () => {
    it('exists', () => void assert.equal(typeof rigBuildMessage, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigBuildMessage.impl, 'function'));

    it('returns failure or SY_ABORT outcome from resolveAllSlots directly', async () => {
        const failed = {pass: null, fail: 'slot.rig.js resolveAllSlots E.slot: Failed to resolve slot "tag"'};
        const aborted = {pass: SY_ABORT, fail: null};
        const interpolate = spy();

        assert.deepEqual(
            await rigBuildMessage({config: CONFIG, resolveAllSlots: async () => failed, interpolate: interpolate.mk}),
            failed,
        );
        assert.deepEqual(
            await rigBuildMessage({config: CONFIG, resolveAllSlots: async () => aborted, interpolate: interpolate.mk}),
            aborted,
        );
        assert.equal(interpolate.ut.numCalls, 0);
    });

    it('returns fail outcome if resolveAllSlots returns empty pass', async () => {
        const actual = await rigBuildMessage({
            config: CONFIG,
            resolveAllSlots: async () => ({pass: null, fail: null}),
            interpolate: noop,
        });

        assert.equal(actual.pass, null);
        assert.match(actual.fail, /message\.rig\.js buildMessage E\.empty: Empty outcome from slot resolution/);
    });

    it('returns flop outcome if interpolate fails', async () => {
        const pass = new Error('template error');
        const actual = await rigBuildMessage({
            config: CONFIG,
            resolveAllSlots: async () => ({pass: {slots: {subject: 'hi'}, answers: {subject: 'hi'}}, fail: null}),
            interpolate: () => ({pass, fail: 'slot.rig.js interpolate E.template: Bad template'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /message\.rig\.js buildMessage E\.format: Failed to format commit subject/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns fail outcome if interpolated subject trims to empty', async () => {
        const actual = await rigBuildMessage({
            config: CONFIG,
            resolveAllSlots: async () => ({pass: {slots: {subject: '   '}, answers: {subject: '   '}}, fail: null}),
            interpolate: () => ({pass: '   ', fail: null}),
        });

        assert.equal(actual.pass, null);
        assert.match(actual.fail, /message\.rig\.js buildMessage E\.subject: Commit subject cannot be empty/);
    });

    each(
        'fails schema validation on invalid config or missing dependencies',
        [
            [
                {pass: null, fail: `${EA} config: Config must be a non-empty object`},
                {resolveAllSlots: noop, interpolate: noop},
            ],
            [
                {pass: null, fail: `${EA} config: Config "format" must be a non-empty string`},
                {config: {format: '  ', slots: CONFIG.slots}, resolveAllSlots: noop, interpolate: noop},
            ],
            [
                {pass: null, fail: `${EA} config: Config "slots" must be a non-empty object`},
                {config: {format: '{{subject}}', slots: MT.object}, resolveAllSlots: noop, interpolate: noop},
            ],
            [
                {pass: null, fail: `${EA} interpolate`},
                {config: CONFIG, resolveAllSlots: noop},
            ],
            [
                {pass: null, fail: `${EA} resolveAllSlots`},
                {config: CONFIG, interpolate: noop},
            ],
        ],
        (result, options) => {
            const actual = rigBuildMessage(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'resolves all slots and formats trimmed subject and body',
        [
            [
                {
                    fail: null,
                    pass: {
                        subject: '✨ new(rig): add tests',
                        body: '',
                        answers: {tag: '1', area: '1', subject: 'add tests'},
                    },
                },
                {defaults: {tag: '1'}, force: false, given: {subject: 'add tests'}, interactive: true},
                {
                    resolved: {
                        slots: {tag: '✨ new', area: '(rig)', subject: 'add tests'},
                        answers: {tag: '1', area: '1', subject: 'add tests'},
                    },
                    formatted: '  ✨ new(rig): add tests  ',
                },
            ],
            [
                {
                    fail: null,
                    pass: {
                        subject: '✨ new: add tests',
                        body: 'Detailed rationale',
                        answers: {tag: '1', area: '', subject: 'add tests', body: 'Detailed rationale'},
                    },
                },
                {interactive: false},
                {
                    resolved: {
                        slots: {tag: '✨ new', area: '', subject: 'add tests', body: '  Detailed rationale  '},
                        answers: {tag: '1', area: '', subject: 'add tests', body: 'Detailed rationale'},
                    },
                    formatted: '✨ new: add tests',
                },
            ],
        ],
        async (expected, options, context) => {
            const resolveAllSlots = spy(async () => ({pass: context.resolved, fail: null}));
            const interpolate = spy(() => ({pass: context.formatted, fail: null}));

            const actual = await rigBuildMessage({
                ...options,
                config: CONFIG,
                resolveAllSlots: resolveAllSlots.mk,
                interpolate: interpolate.mk,
            });

            assert.deepEqual(actual, expected);
            assert.equal(resolveAllSlots.ut.numCalls, 1);
            assert.deepEqual(resolveAllSlots.ut.fst.opts, {
                defaults: options.defaults ?? {},
                force: Boolean(options.force),
                given: options.given ?? {},
                interactive: Boolean(options.interactive),
                slots: CONFIG.slots,
            });
            assert.equal(interpolate.ut.numCalls, 1);
            assert.deepEqual(interpolate.ut.fst.opts, {
                template: CONFIG.format,
                slots: context.resolved.slots,
            });
        },
    );
});
