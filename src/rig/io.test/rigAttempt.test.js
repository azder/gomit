import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigAttempt} from '#src/rig/io.rig.js';

const {each} = nodest();

describe('function rigAttempt', () => {
    it('exists', () => void assert.equal(typeof rigAttempt, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigAttempt.impl, 'function'));

    it('returns toss outcome with Error if execFileSync throws', () => {
        const boom = new Error('exit 128');
        const actual = rigAttempt({
            cmd: 'git',
            args: ['status'],
            execFileSync: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js attempt E\.attempt: git status failed: exit 128/);
    });

    each(
        'fails schema validation on missing execFileSync or empty cmd',
        [
            [{pass: null, fail: 'define.util.js define E.args: attempt: execFileSync'}, {cmd: 'git'}],
            [
                {pass: null, fail: 'define.util.js define E.args: attempt: cmd'},
                {execFileSync: () => '', cmd: '   '},
            ],
        ],
        (expected, options) => assert.deepEqual(rigAttempt(options), expected),
    );

    each(
        'invokes execFileSync with pruned options and returns pass outcome',
        [
            [{fail: null, pass: 'ok'}, {cmd: 'git'}, [['git', [], void 1]]],
            [
                {fail: null, pass: 'head\0body'},
                {cmd: 'git', args: ['log', '-1'], encoding: 'utf8'},
                [['git', ['log', '-1'], {encoding: 'utf8'}]],
            ],
            [
                {fail: null, pass: ''},
                {cmd: 'git', args: ['commit', '-m', 'hi'], stdio: 'inherit'},
                [['git', ['commit', '-m', 'hi'], {stdio: 'inherit'}]],
            ],
        ],
        (expected, options, expectedCalls) => {
            const seen = [];
            const execFileSync = (...args) => {
                seen.push(args);
                return expected.pass;
            };

            assert.deepEqual(rigAttempt({execFileSync, ...options}), expected);
            assert.deepEqual(seen, expectedCalls);
        },
    );
});
