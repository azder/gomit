import {nodest} from '#src/nodest.js';
import {rigDraftMessage} from '#src/rig/message.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: draftMessage:';

const SY_ABORT = Symbol.for('gomit:abort');

const CONFIG = Object.freeze({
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

describe('function rigDraftMessage', () => {
    it('exists', () => void assert.equal(typeof rigDraftMessage, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigDraftMessage.impl, 'function'));

    it('returns failure or SY_ABORT outcome from buildMessage without calling confirmCommit', async () => {
        const failed = {pass: null, fail: 'message.rig.js buildMessage E.subject: Empty subject'};
        const aborted = {pass: SY_ABORT, fail: null};
        const confirmCommit = spy();

        assert.deepEqual(
            await rigDraftMessage({
                config: CONFIG,
                needConfirm: true,
                buildMessage: async () => failed,
                confirmCommit: confirmCommit.mk,
            }),
            failed,
        );
        assert.deepEqual(
            await rigDraftMessage({
                config: CONFIG,
                needConfirm: true,
                buildMessage: async () => aborted,
                confirmCommit: confirmCommit.mk,
            }),
            aborted,
        );
        assert.equal(confirmCommit.ut.numCalls, 0);
    });

    it('returns flop outcome if confirmCommit fails', async () => {
        const pass = new Error('prompt failed');
        const actual = await rigDraftMessage({
            config: CONFIG,
            needConfirm: true,
            buildMessage: async () => ({
                pass: {subject: 'fix bug', body: '', answers: {subject: 'fix bug'}},
                fail: null,
            }),
            confirmCommit: async () => ({pass, fail: 'message.rig.js confirmCommit E.ask: Failed'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /message\.rig\.js draftMessage E\.confirm: Failed to confirm commit/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns SY_ABORT outcome if confirmCommit cancels', async () => {
        const actual = await rigDraftMessage({
            config: CONFIG,
            needConfirm: true,
            buildMessage: async () => ({
                pass: {subject: 'fix bug', body: '', answers: {subject: 'fix bug'}},
                fail: null,
            }),
            confirmCommit: async () => ({pass: SY_ABORT, fail: null}),
        });

        assert.deepEqual(actual, {pass: SY_ABORT, fail: null});
    });

    it('re-runs buildMessage with previous answers as defaults when confirmCommit returns redo', async () => {
        const drafts = [
            {subject: 'first draft', body: 'body 1', answers: {subject: 'first draft', body: 'body 1'}},
            {subject: 'second draft', body: 'body 2', answers: {subject: 'second draft', body: 'body 2'}},
        ];
        const decisions = ['redo', 'yes'];

        const buildMessage = spy(async () => ({pass: drafts.shift(), fail: null}));
        const confirmCommit = spy(async () => ({pass: decisions.shift(), fail: null}));

        const actual = await rigDraftMessage({
            config: CONFIG,
            defaults: {subject: 'initial'},
            force: false,
            given: {body: 'body 1'},
            interactive: true,
            needConfirm: true,
            buildMessage: buildMessage.mk,
            confirmCommit: confirmCommit.mk,
        });

        assert.deepEqual(actual, {
            fail: null,
            pass: {subject: 'second draft', body: 'body 2', answers: {subject: 'second draft', body: 'body 2'}},
        });
        assert.equal(buildMessage.ut.numCalls, 2);
        assert.deepEqual(buildMessage.ut.fst.opts.defaults, {subject: 'initial'});
        assert.deepEqual(buildMessage.ut.nth(1).opts.defaults, {subject: 'first draft', body: 'body 1'});
        assert.equal(confirmCommit.ut.numCalls, 2);
        assert.deepEqual(confirmCommit.ut.all.opts, [
            {subject: 'first draft', body: 'body 1'},
            {subject: 'second draft', body: 'body 2'},
        ]);
    });

    each(
        'fails schema validation on invalid config or missing dependencies',
        [
            [
                {pass: null, fail: `${EA} config: Config must be a non-empty object`},
                {buildMessage: noop, confirmCommit: noop},
            ],
            [
                {pass: null, fail: `${EA} buildMessage`},
                {config: CONFIG, confirmCommit: noop},
            ],
            [
                {pass: null, fail: `${EA} confirmCommit`},
                {config: CONFIG, buildMessage: noop},
            ],
        ],
        (result, options) => {
            const actual = rigDraftMessage(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'returns drafted message directly when needConfirm is false or confirmed with yes',
        [
            [
                {fail: null, pass: {subject: 'add tests', body: '', answers: {subject: 'add tests'}}},
                {needConfirm: false, interactive: false, given: {subject: 'add tests'}},
                {message: {subject: 'add tests', body: '', answers: {subject: 'add tests'}}, confirmCalls: 0},
            ],
            [
                {fail: null, pass: {subject: 'add tests', body: 'Details', answers: {subject: 'add tests'}}},
                {needConfirm: true, interactive: true, defaults: {subject: 'old'}},
                {message: {subject: 'add tests', body: 'Details', answers: {subject: 'add tests'}}, confirmCalls: 1},
            ],
        ],
        async (expected, options, context) => {
            const buildMessage = spy(async () => ({pass: context.message, fail: null}));
            const confirmCommit = spy(async () => ({pass: 'yes', fail: null}));

            const actual = await rigDraftMessage({
                ...options,
                config: CONFIG,
                buildMessage: buildMessage.mk,
                confirmCommit: confirmCommit.mk,
            });

            assert.deepEqual(actual, expected);
            assert.equal(buildMessage.ut.numCalls, 1);
            assert.equal(confirmCommit.ut.numCalls, context.confirmCalls);
        },
    );
});
