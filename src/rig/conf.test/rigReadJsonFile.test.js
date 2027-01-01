import {nodest} from '#src/nodest.js';
import {rigReadJsonFile} from '#src/rig/conf.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {noop, spy, each} = nodest();

const EA = 'define.util.js define E.args: readJsonFile:';

describe('function rigReadJsonFile', () => {
    it('exists', () => void assert.equal(typeof rigReadJsonFile, 'function'));
    it('implementation exists', () => {
        assert.equal(typeof rigReadJsonFile.impl, 'function');
    });

    it('returns flop outcome if readFile fails', () => {
        const pass = new Error('ENOENT');
        const parseJson = spy();
        const actual = rigReadJsonFile({
            filePath: '/missing.json',
            readFileSync: noop,
            readFile: () => ({
                pass,
                fail: 'io.rig.js readFile E.read: Failed to read',
            }),
            parseJson: parseJson.mk,
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /readJsonFile E\.read: Failed to read/);
        assert.equal(actual.stack.length, 2);
        assert.equal(parseJson.ut.numCalls, 0);
    });

    it('returns flop outcome if parseJson fails', () => {
        const pass = new SyntaxError('Bad token');
        const actual = rigReadJsonFile({
            filePath: '/bad.json',
            readFileSync: noop,
            readFile: () => ({pass: '{bad', fail: null}),
            parseJson: () => ({
                pass,
                fail: 'conf.rig.js parseJson E.parse: Invalid JSON',
            }),
        });

        assert.equal(actual.pass, pass);
        assert.match(actual.fail, /readJsonFile E\.parse: Failed to parse/);
        assert.equal(actual.stack.length, 2);
    });

    each(
        'fails schema validation on missing dependencies or blank filePath',
        [
            [
                {pass: null, fail: `${EA} parseJson`},
                {readFile: noop, readFileSync: noop, filePath: '/a.json'},
            ],
            [
                {pass: null, fail: `${EA} readFile`},
                {parseJson: noop, readFileSync: noop, filePath: '/a.json'},
            ],
            [
                {pass: null, fail: `${EA} filePath`},
                {
                    parseJson: noop,
                    readFile: noop,
                    readFileSync: noop,
                    filePath: '   ',
                },
            ],
        ],
        (result, options) => {
            const actual = rigReadJsonFile(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );

    each(
        'reads file and parses JSON contents into pass outcome',
        [
            [
                {fail: null, pass: {format: '{{subject}}'}},
                {filePath: '/gomit.conf.json'},
                {raw: '{"format":"{{subject}}"}'},
            ],
            [{fail: null, pass: [1, 2]}, {filePath: '/list.json'}, {raw: '[1,2]'}],
        ],
        (result, options, context) => {
            const readFile = spy(() => ({pass: context.raw, fail: null}));
            const parseJson = spy(() => ({pass: result.pass, fail: null}));
            const actual = rigReadJsonFile({
                ...options,
                logW: noop,
                readFileSync: noop,
                readFile: readFile.mk,
                parseJson: parseJson.mk,
            });

            assert.deepEqual(actual, result);
            assert.equal(readFile.ut.numCalls, 1);
            assert.partialDeepStrictEqual(readFile.ut.fst.opts, {
                readFileSync: noop,
                filePath: options.filePath,
            });
            assert.equal(parseJson.ut.numCalls, 1);
            assert.deepEqual(parseJson.ut.fst.opts, {
                logW: noop,
                raw: context.raw,
                source: options.filePath,
            });
        },
    );
});
