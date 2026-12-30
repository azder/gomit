import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigReadJsonFile} from '#src/rig/conf.rig.js';

const {noop, each} = nodest();

describe('function rigReadJsonFile', () => {
    it('exists', () => void assert.equal(typeof rigReadJsonFile, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigReadJsonFile.impl, 'function'));

    it('returns flop outcome if readFile fails', () => {
        const pass = new Error('ENOENT');
        const actual = rigReadJsonFile({
            filePath: '/missing.json',
            readFileSync: noop,
            readFile: () => ({pass, fail: 'io.rig.js readFile E.read: Failed to read /missing.json: ENOENT'}),
            parseJson: noop,
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /conf\.rig\.js readJsonFile E\.read: Failed to read \/missing\.json/);
        assert.equal(actual.stack.length, 2);
    });

    it('returns flop outcome if parseJson fails', () => {
        const pass = new SyntaxError('Unexpected token');
        const actual = rigReadJsonFile({
            filePath: '/bad.json',
            readFileSync: noop,
            readFile: () => ({pass: '{bad}', fail: null}),
            parseJson: () => ({pass, fail: 'conf.rig.js parseJson E.parse: Invalid JSON in /bad.json'}),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /conf\.rig\.js readJsonFile E\.parse: Failed to parse \/bad\.json/);
        assert.equal(actual.stack.length, 2);
    });

    each(
        'fails schema validation on missing dependencies or blank filePath',
        [
            [
                {pass: null, fail: 'define.util.js define E.args: readJsonFile: parseJson'},
                {readFile: noop, readFileSync: noop, filePath: '/a.json'},
            ],
            [
                {pass: null, fail: 'define.util.js define E.args: readJsonFile: readFile'},
                {parseJson: noop, readFileSync: noop, filePath: '/a.json'},
            ],
            [
                {pass: null, fail: 'define.util.js define E.args: readJsonFile: filePath'},
                {parseJson: noop, readFile: noop, readFileSync: noop, filePath: '   '},
            ],
        ],
        (expected, options) => assert.deepEqual(rigReadJsonFile(options), expected),
    );

    each(
        'reads and parses JSON file contents into pass outcome',
        [
            [{fail: null, pass: {dryRun: true}}, {filePath: '/a.json'}, '{"dryRun":true}'],
            [{fail: null, pass: Array.of(1, 2)}, {filePath: '/b.json'}, '[1,2]'],
        ],
        (expected, options, raw) => {
            const seen = [];
            const actual = rigReadJsonFile({
                ...options,
                readFileSync: noop,
                readFile: $ => {
                    seen.push(['readFile', $.filePath]);
                    return {pass: raw, fail: null};
                },
                parseJson: $ => {
                    seen.push(['parseJson', $.raw, $.source]);
                    return expected;
                },
            });

            assert.deepEqual(actual, expected);
            assert.deepEqual(seen, [
                ['readFile', options.filePath],
                ['parseJson', raw, options.filePath],
            ]);
        },
    );
});
