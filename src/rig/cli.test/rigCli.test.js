import {nodest} from '#src/nodest.js';
import {rigCli} from '#src/rig/cli.rig.js';
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

const {each, MT} = nodest();

const SY_INVALID = Symbol.for('gomit:invalid');

const D = Object.freeze({
    amend: false,
    build: false,
    cliArgs: MT.array,
    config: null,
    dryRun: void 1,
    force: false,
    help: false,
    interactive: true,
    slots: MT.object,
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
            [{fail: null, pass: {...D}}, {parseArgs: () => ({values: MT.object, positionals: MT.array})}],
            [
                {fail: null, pass: {...D, cliArgs: ['fix bug']}},
                {parseArgs: () => ({values: MT.object, positionals: ['fix bug']})},
            ],
            [{fail: null, pass: {...D, amend: true}}, {parseArgs: () => ({values: MT.object, positionals: ['amend']})}],
            [
                {fail: null, pass: {...D, amend: true, cliArgs: ['extra']}},
                {parseArgs: () => ({values: MT.object, positionals: ['amend', 'extra']})},
            ],
            [
                {fail: null, pass: {...D, build: true, interactive: false}},
                {parseArgs: () => ({values: MT.object, positionals: ['build']})},
            ],
            [
                {fail: null, pass: {...D, build: true, interactive: true}},
                {parseArgs: () => ({values: {interactive: true}, positionals: ['build']})},
            ],
            [
                {fail: null, pass: {...D, interactive: false}},
                {parseArgs: () => ({values: {interactive: false}, positionals: MT.array})},
            ],
            [
                {fail: null, pass: {...D, dryRun: true}},
                {parseArgs: () => ({values: {'dry-run': true}, positionals: MT.array})},
            ],
            [
                {fail: null, pass: {...D, dryRun: false}},
                {parseArgs: () => ({values: {'dry-run': false}, positionals: MT.array})},
            ],
            [
                {fail: null, pass: {...D, verbose: true}},
                {parseArgs: () => ({values: {verbose: true}, positionals: MT.array})},
            ],
            [
                {fail: null, pass: {...D, verbose: false}},
                {parseArgs: () => ({values: {verbose: false}, positionals: MT.array})},
            ],
            [{fail: null, pass: {...D, yes: true}}, {parseArgs: () => ({values: {yes: true}, positionals: MT.array})}],
            [
                {fail: null, pass: {...D, force: true, help: true, config: 'custom.json'}},
                {
                    parseArgs: () => ({
                        values: {force: true, help: true, config: '  custom.json  '},
                        positionals: MT.array,
                    }),
                },
            ],
            [
                {fail: null, pass: {...D, slots: {tag: 'new', 'tag.emoji': '✨'}}},
                {parseArgs: () => ({values: {slot: ['tag=new', 'tag.emoji=✨']}, positionals: MT.array})},
            ],
        ],
        (expected, options) => assert.deepEqual(rigCli(options), expected),
    );

    each(
        'returns SY_INVALID bail outcome on invalid slot entries or ERR_PARSE_ARGS_* errors',
        [
            [
                {
                    pass: SY_INVALID,
                    fail: 'Invalid slot argument "missing-equals", expected <name>=<value>',
                },
                {parseArgs: () => ({values: {slot: ['missing-equals']}, positionals: MT.array})},
            ],
            [
                {
                    pass: SY_INVALID,
                    fail: 'Invalid slot argument "=value", expected <name>=<value>',
                },
                {parseArgs: () => ({values: {slot: ['=value']}, positionals: MT.array})},
            ],
            [
                {
                    pass: SY_INVALID,
                    fail: "Unknown option '--bad'",
                },
                {
                    parseArgs: () => {
                        throw Object.assign(new Error("Unknown option '--bad'"), {
                            code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION',
                        });
                    },
                },
            ],
        ],
        (expected, options) => assert.partialDeepStrictEqual(rigCli(options), expected),
    );
});
