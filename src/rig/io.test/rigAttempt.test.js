import {nodest} from '#src/nodest.js';
import {rigAttempt} from '#src/rig/io.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each, MT} = nodest();

const EA = 'define.util.js define E.args: attempt:';

describe('function rigAttempt', () => {
    it('exists', () => void assert.equal(typeof rigAttempt, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigAttempt.impl, 'function');
    });

    it('returns toss outcome with Error if execFileSync throws', () => {
        const boom = new Error('git failed');
        const actual = rigAttempt({
            cmd: 'git',
            args: ['log', '-1'],
            execFileSync: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /attempt E\.attempt: git log -1 failed: git/);
    });

    each(
        'fails schema validation on missing execFileSync or empty cmd',
        [
            [{pass: null, fail: `${EA} execFileSync`}, {cmd: 'git'}],
            [
                {pass: null, fail: `${EA} cmd`},
                {execFileSync: noop, cmd: '   '},
            ],
        ],
        (result, options) => {
            const actual = rigAttempt(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'executes command and forwards args, encoding, and stdio',
        [
            [
                {fail: null, pass: 'abc123\n'},
                {cmd: 'git', args: ['rev-parse', 'HEAD']},
                {
                    output: 'abc123\n',
                    expectedArgs: ['git', ['rev-parse', 'HEAD'], void 1],
                },
            ],
            [
                {fail: null, pass: ''},
                {cmd: 'git', encoding: 'utf8', stdio: 'inherit'},
                {
                    output: '',
                    expectedArgs: ['git', MT.array, {encoding: 'utf8', stdio: 'inherit'}],
                },
            ],
        ],
        (result, options, context) => {
            const execFileSync = spy(() => context.output);
            const actual = rigAttempt({
                ...options,
                execFileSync: execFileSync.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(execFileSync.ut.numCalls, 1);
            assert.deepEqual(execFileSync.ut.fst.args, context.expectedArgs);
        },
    );
});
