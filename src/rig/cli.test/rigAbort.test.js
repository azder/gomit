import {nodest} from '#src/nodest.js';
import {rigAbort} from '#src/rig/cli.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, each} = nodest();

const SY_INVALID = Symbol.for('gomit:invalid');

describe('function rigAbort', () => {
    it('exists', () => void assert.equal(typeof rigAbort, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigAbort.impl, 'function'));

    it('falls back to E.unknown if outcome.fail is blank', () => {
        const logs = [];
        const codes = [];
        const outcome = {pass: null, fail: '   '};
        const actual = rigAbort({
            logE: $ => logs.push($),
            exit: code => codes.push(code),
            outcome,
            verbose: false,
        });

        assert.equal(actual, outcome);
        assert.deepEqual(codes, [1]);
        assert.match(logs[0], /cli\.rig\.js abort E\.unknown: Unknown error/);
    });

    it('logs Error stack if verbose is true and outcome.pass is an Error', () => {
        const logs = [];
        const codes = [];
        const err = new Error('boom');
        const outcome = {pass: err, fail: 'Outer fail', stack: ['outer E.x: Outer fail', 'inner E.y: boom']};

        rigAbort({
            logE: $ => logs.push($),
            exit: code => codes.push(code),
            outcome,
            verbose: true,
        });

        assert.equal(logs[0], 'outer E.x: Outer fail\n  <- inner E.y: boom');
        assert.match(logs[1], /Error: boom/);
        assert.deepEqual(codes, [1]);
    });

    each(
        'fails schema validation on missing exit, logE, or non-failing outcome',
        [
            [
                {pass: null, fail: 'define.util.js define E.args: abort: exit'},
                {logE: noop, outcome: {pass: null, fail: 'err'}},
            ],
            [
                {pass: null, fail: 'define.util.js define E.args: abort: outcome'},
                {exit: noop, logE: noop, outcome: {pass: 'ok', fail: null}},
            ],
        ],
        (expected, options) => assert.deepEqual(rigAbort(options), expected),
    );

    each(
        'logs failure trace and exits with code 1 across invalid and error outcomes',
        [
            [
                {pass: SY_INVALID, fail: 'Bad input', stack: ['cli E.args: Bad input']},
                {outcome: {pass: SY_INVALID, fail: 'Bad input', stack: ['cli E.args: Bad input']}, verbose: false},
                ['Bad input'],
                Array.of(1),
            ],
            [
                {pass: SY_INVALID, fail: 'Bad input', stack: ['cli E.args: Bad input']},
                {outcome: {pass: SY_INVALID, fail: 'Bad input', stack: ['cli E.args: Bad input']}, verbose: true},
                ['Bad input\n', 'cli E.args: Bad input'],
                Array.of(1),
            ],
            [
                {pass: null, fail: 'Outer fail', stack: ['outer E.x: Outer fail', 'inner E.y: boom']},
                {
                    outcome: {pass: null, fail: 'Outer fail', stack: ['outer E.x: Outer fail', 'inner E.y: boom']},
                    verbose: false,
                },
                ['outer E.x: Outer fail\n  <- inner E.y: boom'],
                Array.of(1),
            ],
        ],
        (expected, options, expectedLogs, expectedCodes) => {
            const logs = [];
            const codes = [];
            const actual = rigAbort({
                ...options,
                logE: $ => logs.push($),
                exit: code => codes.push(code),
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(logs, expectedLogs);
            assert.deepEqual(codes, expectedCodes);
        },
    );
});
