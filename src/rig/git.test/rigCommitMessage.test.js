import {nodest} from '#src/nodest.js';
import {rigCommitMessage} from '#src/rig/git.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: commitMessage:';

describe('function rigCommitMessage', () => {
    it('exists', () => void assert.equal(typeof rigCommitMessage, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigCommitMessage.impl, 'function'));

    it('returns flop outcome if attempt fails', () => {
        const pass = new Error('nothing to commit');
        const actual = rigCommitMessage({
            subject: '✨ new: add tests',
            write: noop,
            attempt: () => ({pass, fail: 'io.rig.js attempt E.attempt: git commit -m "✨ new: add tests" failed'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /git\.rig\.js commitMessage E\.commit: Git commit failed/);
        assert.equal(actual.stack.length, 2);
    });

    each(
        'fails schema validation on missing dependencies or blank subject',
        [
            [
                {pass: null, fail: `${EA} attempt`},
                {write: noop, subject: 'hi'},
            ],
            [
                {pass: null, fail: `${EA} write`},
                {attempt: noop, subject: 'hi'},
            ],
            [
                {pass: null, fail: `${EA} subject`},
                {attempt: noop, write: noop, subject: '   '},
            ],
        ],
        (result, options) => {
            const actual = rigCommitMessage(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'writes preview in build or dryRun modes without calling attempt',
        [
            [
                {fail: null, pass: true},
                {build: true, subject: '✨ new: add tests', body: 'Details here'},
                '✨ new: add tests\n\nDetails here\n',
            ],
            [
                {fail: null, pass: true},
                {dryRun: true, subject: '✨ new: add tests'},
                '\n[gomit dry run] git commit -m "✨ new: add tests"\n\n✨ new: add tests\n',
            ],
            [
                {fail: null, pass: true},
                {dryRun: true, amend: true, subject: 'fix', body: 'Line 1\nLine 2'},
                '\n[gomit dry run] git commit --amend -m fix -m "Line 1\\nLine 2"\n\nfix\n\nLine 1\nLine 2\n',
            ],
        ],
        (expected, options, what) => {
            const {mk: write, ut: utWrite} = spy();
            const {mk: attempt, ut: utAttempt} = spy();
            const actual = rigCommitMessage({...options, write, attempt});

            assert.deepEqual(actual, expected);
            assert.equal(utAttempt.numCalls, 0);
            assert.equal(utWrite.numCalls, 1);
            assert.deepEqual(utWrite.fst.args, [{what}]);
        },
    );

    each(
        'invokes attempt with inherited stdio and git commit arguments',
        [
            [
                {fail: null, pass: true},
                {subject: '✨ new: add tests'},
                [{stdio: 'inherit', cmd: 'git', args: ['commit', '-m', '✨ new: add tests']}],
            ],
            [
                {fail: null, pass: true},
                {amend: true, subject: '✨ new: add tests', body: 'More context'},
                [
                    {
                        stdio: 'inherit',
                        cmd: 'git',
                        args: ['commit', '--amend', '-m', '✨ new: add tests', '-m', 'More context'],
                    },
                ],
            ],
        ],
        (expected, options, expectedArgs) => {
            const {mk: attempt, ut} = spy(() => expected);
            const actual = rigCommitMessage({...options, write: noop, attempt});

            assert.deepEqual(actual, expected);
            assert.equal(ut.numCalls, 1);
            assert.deepEqual(ut.fst.args, expectedArgs);
        },
    );
});
