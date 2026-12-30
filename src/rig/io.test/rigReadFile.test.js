import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigReadFile} from '#src/rig/io.rig.js';

const {each} = nodest();

describe('function rigReadFile', () => {
    it('exists', () => void assert.equal(typeof rigReadFile, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigReadFile.impl, 'function'));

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
            [{pass: null, fail: 'define.util.js define E.args: readFile: readFileSync'}, {filePath: '/a.json'}],
            [
                {pass: null, fail: 'define.util.js define E.args: readFile: filePath'},
                {readFileSync: () => '', filePath: '   '},
            ],
        ],
        (expected, options) => assert.deepEqual(rigReadFile(options), expected),
    );

    each(
        'reads file contents with utf8 encoding into pass outcome',
        [
            [{fail: null, pass: '{"ok":true}'}, '/a.json', '{"ok":true}'],
            [{fail: null, pass: ''}, '/empty.json', ''],
        ],
        (expected, filePath, content) => {
            const seen = [];
            const readFileSync = (...args) => {
                seen.push(args);
                return content;
            };

            assert.deepEqual(rigReadFile({readFileSync, filePath}), expected);
            assert.deepEqual(seen, [[filePath, 'utf8']]);
        },
    );
});
