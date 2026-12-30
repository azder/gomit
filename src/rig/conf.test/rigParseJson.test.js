import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigParseJson} from '#src/rig/conf.rig.js';

const {each} = nodest();

describe('function rigParseJson', () => {
    it('exists', () => void assert.equal(typeof rigParseJson, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigParseJson.impl, 'function'));

    each(
        'fails schema validation if raw is not a string',
        [
            [{pass: null, fail: 'define.util.js define E.args: parseJson: raw'}, {raw: null}],
            [{pass: null, fail: 'define.util.js define E.args: parseJson: raw'}, {raw: 123}],
        ],
        (expected, options) => assert.deepEqual(rigParseJson(options), expected),
    );

    each(
        'returns toss outcome with SyntaxError if JSON is invalid',
        [
            [{fail: /Invalid JSON in <input>:/}, {raw: '{bad}'}],
            [{fail: /Invalid JSON in custom\.json:/}, {raw: '{bad}', source: '  custom.json  '}],
        ],
        (expected, options) => {
            const actual = rigParseJson(options);
            assert.equal(Error.isError(actual.pass), true);
            assert.match(actual.fail, expected.fail);
        },
    );

    each(
        'parses valid JSON strings into pass outcomes',
        [
            [{fail: null, pass: {dryRun: true}}, {raw: '{"dryRun":true}'}],
            [{fail: null, pass: [1, 2, 3]}, {raw: '[1, 2, 3]'}],
            [{fail: null, pass: null}, {raw: 'null'}],
            [{fail: null, pass: 42}, {raw: '42'}],
        ],
        (expected, options) => assert.deepEqual(rigParseJson(options), expected),
    );
});
