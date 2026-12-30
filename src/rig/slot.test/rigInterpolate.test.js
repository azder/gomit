import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigInterpolate} from '#src/rig/slot.rig.js';

const {each} = nodest();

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
                {pass: null, fail: 'define.util.js define E.args: interpolate: template'},
                {template: '   ', slots: {a: '1'}},
            ],
            [
                {pass: null, fail: 'define.util.js define E.args: interpolate: slots'},
                {template: '{{a}}', slots: {}},
            ],
            [
                {
                    pass: null,
                    fail: 'define.util.js define E.args: interpolate: syntax: Syntax must be a RegExp, got bad',
                },
                {template: '{{a}}', syntax: 'bad', slots: {a: '1'}},
            ],
        ],
        (expected, options) => assert.deepEqual(rigInterpolate(options), expected),
    );
});
