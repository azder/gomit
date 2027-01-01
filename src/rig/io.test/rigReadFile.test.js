import {nodest} from '#src/nodest.js';
import {rigReadFile} from '#src/rig/io.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: readFile:';

describe('function rigReadFile', () => {
    it('exists', () => void assert.equal(typeof rigReadFile, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigReadFile.impl, 'function');
    });

    it('returns toss outcome with Error if readFileSync throws', () => {
        const boom = new Error('ENOENT');
        const actual = rigReadFile({
            filePath: '/missing.json',
            readFileSync: () => {
                throw boom;
            },
        });

        assert.equal(actual.pass, boom);
        assert.match(actual.fail, /io\.rig\.js readFile E\.read: Failed to read \/missing\.json: ENOENT/);
    });

    each(
        'fails schema validation on missing readFileSync or empty filePath',
        [
            [{pass: null, fail: `${EA} readFileSync`}, {filePath: '/a.json'}],
            [
                {pass: null, fail: `${EA} filePath`},
                {readFileSync: noop, filePath: '   '},
            ],
        ],
        (result, options) => {
            const actual = rigReadFile(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'reads file contents with utf8 encoding into pass outcome',
        [
            [{fail: null, pass: '{"ok":true}'}, {filePath: '/a.json'}, {content: '{"ok":true}'}],
            [{fail: null, pass: ''}, {filePath: '/empty.json'}, {content: ''}],
        ],
        (result, options, context) => {
            const readFileSync = spy(() => context.content);
            const actual = rigReadFile({
                ...options,
                readFileSync: readFileSync.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(readFileSync.ut.numCalls, 1);
            assert.deepEqual(readFileSync.ut.fst.args, [options.filePath, 'utf8']);
        },
    );
});
