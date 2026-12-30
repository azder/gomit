import {nodest} from '#src/nodest.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {rigCli} from '#src/rig/cli.rig.js';

const {each} = nodest();

const SY_INVALID = Symbol.for('gomit:invalid');

const D = Object.freeze({
    amend: false,
    build: false,
    cliArgs: [],
    config: null,
    dryRun: void 1,
    force: false,
    help: false,
    interactive: true,
    slots: {},
    verbose: void 1,
    yes: false,
});

describe('function rigCli', () => {
    it('exists', () => void assert.equal(typeof rigCli, 'function'));
    it('implementation exists', () => void assert.equal(typeof rigCli.impl, 'function'));

    it('returns toss outcome with Error in pass if parseArgs throws non-parse error', () => {
        const pass = new TypeError('unexpected');
        const res = rigCli({
            parseArgs: () => {
                throw pass;
            },
        });
        assert.partialDeepStrictEqual(res, {pass});
        assert.match(res.fail, /cli\.rig\.js cli E\.args: unexpected/);
    });

    each(
        'maps parsed values and positionals into normalized CLI overrides',
        [
            [{fail: null, pass: {...D}}, () => ({values: {}, positionals: []})],
            [{fail: null, pass: {...D, cliArgs: ['fix bug']}}, () => ({values: {}, positionals: ['fix bug']})],
            [{fail: null, pass: {...D, amend: true}}, () => ({values: {}, positionals: ['amend']})],
            [
                {fail: null, pass: {...D, amend: true, cliArgs: ['extra']}},
                () => ({values: {}, positionals: ['amend', 'extra']}),
            ],
            [{fail: null, pass: {...D, build: true, interactive: false}}, () => ({values: {}, positionals: ['build']})],
            [
                {fail: null, pass: {...D, build: true, interactive: true}},
                () => ({values: {interactive: true}, positionals: ['build']}),
            ],
            [{fail: null, pass: {...D, interactive: false}}, () => ({values: {interactive: false}, positionals: []})],
            [{fail: null, pass: {...D, dryRun: true}}, () => ({values: {'dry-run': true}, positionals: []})],
            [{fail: null, pass: {...D, dryRun: false}}, () => ({values: {'dry-run': false}, positionals: []})],
            [{fail: null, pass: {...D, verbose: true}}, () => ({values: {verbose: true}, positionals: []})],
            [{fail: null, pass: {...D, verbose: false}}, () => ({values: {verbose: false}, positionals: []})],
            [{fail: null, pass: {...D, yes: true}}, () => ({values: {yes: true}, positionals: []})],
            [
                {fail: null, pass: {...D, force: true, help: true, config: 'custom.json'}},
                () => ({values: {force: true, help: true, config: '  custom.json  '}, positionals: []}),
            ],
            [
                {fail: null, pass: {...D, slots: {tag: 'new', 'tag.emoji': '✨'}}},
                () => ({values: {slot: ['tag=new', 'tag.emoji=✨']}, positionals: []}),
            ],
        ],
        (expected, parseArgs) => assert.deepEqual(rigCli({parseArgs}), expected),
    );

    each(
        'returns SY_INVALID bail outcome on invalid slot entries or ERR_PARSE_ARGS_* errors',
        [
            [
                {
                    pass: SY_INVALID,
                    fail: 'Invalid slot argument "missing-equals", expected <name>=<value>',
                },
                () => ({values: {slot: ['missing-equals']}, positionals: []}),
            ],
            [
                {
                    pass: SY_INVALID,
                    fail: 'Invalid slot argument "=value", expected <name>=<value>',
                },
                () => ({values: {slot: ['=value']}, positionals: []}),
            ],
            [
                {
                    pass: SY_INVALID,
                    fail: "Unknown option '--bad'",
                },
                () => {
                    throw Object.assign(new Error("Unknown option '--bad'"), {code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION'});
                },
            ],
        ],
        (expected, parseArgs) => assert.partialDeepStrictEqual(rigCli({parseArgs}), expected),
    );
});
