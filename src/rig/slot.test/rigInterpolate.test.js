import {nodest} from '#src/nodest.js';
import {rigInterpolate} from '#src/rig/slot.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {each, MT} = nodest();

const EA = 'define.util.js define E.args: interpolate:';

describe('function rigInterpolate', () => {
    it('exists', () => void assert.equal(typeof rigInterpolate, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigInterpolate.impl, 'function'));

    each(
        'replaces matched {{slot}} placeholders and preserves unmatched tokens',
        [
            [
                {fail: null, pass: '✨ new(rig): add tests'},
                {template: '{{tag}}{{area}}: {{subject}}', slots: {tag: '✨ new', area: '(rig)', subject: 'add tests'}},
            ],
            [
                {fail: null, pass: '✨ new: add tests'},
                {template: '{{tag}}{{area}}: {{subject}}', slots: {tag: '✨ new', area: '', subject: 'add tests'}},
            ],
            [
                {fail: null, pass: 'hello {{missing}}'},
                {template: 'hello {{missing}}', slots: {other: 'val'}},
            ],
            [
                {fail: null, pass: '0 / false'},
                {template: '{{zero}} / {{flag}}', slots: {zero: 0, flag: false}},
            ],
            [
                {fail: null, pass: 'custom: ok'},
                {template: 'custom: ${status}', syntax: /\$\{([a-z]+)\}/g, slots: {status: 'ok'}},
            ],
        ],
        (expected, options) => assert.deepEqual(rigInterpolate(options), expected),
    );

    each(
        'fails schema validation on invalid template, syntax, or slots',
        [
            [
                {pass: null, fail: `${EA} template`},
                {template: '   ', slots: {a: '1'}},
            ],
            [
                {pass: null, fail: `${EA} slots`},
                {template: '{{a}}', slots: MT.object},
            ],
            [
                {pass: null, fail: `${EA} syntax: Syntax must be a RegExp, got bad`},
                {template: '{{a}}', syntax: 'bad', slots: {a: '1'}},
            ],
        ],
        (result, options) => {
            const actual = rigInterpolate(options);
            assert.equal(actual.pass, result.pass);
            assert.equal(actual.fail.endsWith(result.fail), true);
        },
    );
});
