import {nodest} from '#src/nodest.js';
import {rigAbort} from '#src/rig/cli.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const SY_INVALID = Symbol.for('gomit:invalid');
const EA = 'define.util.js define E.args: abort:';

describe('function rigAbort', () => {
    it('exists', () => void assert.equal(typeof rigAbort, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigAbort.impl, 'function');
    });

    it('falls back to E.unknown if outcome.fail is blank', () => {
        const logE = spy();
        const exit = spy();
        const outcome = {pass: null, fail: '   '};
        const actual = rigAbort({
            logE: logE.mk,
            exit: exit.mk,
            outcome,
            verbose: false,
        });

        assert.equal(actual, outcome);
        assert.deepEqual(exit.ut.all.opts, [1]);
        assert.match(logE.ut.fst.opts, /cli\.rig\.js abort E\.unknown: Unknown/);
    });

    it('logs Error stack if verbose is true and outcome.pass is Error', () => {
        const logE = spy();
        const exit = spy();
        const err = new Error('boom');
        const outcome = {
            pass: err,
            fail: 'Outer fail',
            stack: ['outer E.x: Outer fail', 'inner E.y: boom'],
        };

        rigAbort({
            logE: logE.mk,
            exit: exit.mk,
            outcome,
            verbose: true,
        });

        assert.equal(logE.ut.fst.opts, 'outer E.x: Outer fail\n  <- inner E.y: boom');
        assert.match(logE.ut.nth(1).opts, /Error: boom/);
        assert.deepEqual(exit.ut.all.opts, [1]);
    });

    each(
        'fails schema validation on missing exit, logE, or outcome',
        [
            [
                {pass: null, fail: `${EA} exit`},
                {logE: noop, outcome: {pass: null, fail: 'err'}},
            ],
            [
                {pass: null, fail: `${EA} outcome`},
                {exit: noop, logE: noop, outcome: {pass: 'ok', fail: null}},
            ],
        ],
        (result, options) => {
            const actual = rigAbort(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'logs failure trace and exits with code 1 across outcomes',
        [
            [
                {
                    pass: SY_INVALID,
                    fail: 'Bad input',
                    stack: ['cli E.args: Bad input'],
                },
                {
                    outcome: {
                        pass: SY_INVALID,
                        fail: 'Bad input',
                        stack: ['cli E.args: Bad input'],
                    },
                    verbose: false,
                },
                {expectedLogs: ['Bad input'], expectedCodes: [1]},
            ],
            [
                {
                    pass: SY_INVALID,
                    fail: 'Bad input',
                    stack: ['cli E.args: Bad input'],
                },
                {
                    outcome: {
                        pass: SY_INVALID,
                        fail: 'Bad input',
                        stack: ['cli E.args: Bad input'],
                    },
                    verbose: true,
                },
                {
                    expectedLogs: ['Bad input\n', 'cli E.args: Bad input'],
                    expectedCodes: [1],
                },
            ],
            [
                {
                    pass: null,
                    fail: 'Outer fail',
                    stack: ['outer E.x: Outer fail', 'inner E.y: boom'],
                },
                {
                    outcome: {
                        pass: null,
                        fail: 'Outer fail',
                        stack: ['outer E.x: Outer fail', 'inner E.y: boom'],
                    },
                    verbose: false,
                },
                {
                    expectedLogs: ['outer E.x: Outer fail\n  <- inner E.y: boom'],
                    expectedCodes: [1],
                },
            ],
        ],
        (result, options, context) => {
            const logE = spy();
            const exit = spy();
            const actual = rigAbort({
                ...options,
                logE: logE.mk,
                exit: exit.mk,
            });

            assert.deepEqual(actual, result);
            assert.deepEqual(logE.ut.all.opts, context.expectedLogs);
            assert.deepEqual(exit.ut.all.opts, context.expectedCodes);
        },
    );
});
