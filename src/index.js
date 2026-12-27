#!/usr/bin/env node

import {SY_ABORT} from '#src/core.const.js';
import {abort, cli, S_HELP} from '#src/rig/cli.rig.js';
import {buildMessage, commitMessage, readLastCommit} from '#src/rig/commit.rig.js';
import {loadConfig} from '#src/rig/conf.rig.js';
import {attempt, createAsk, createWrite} from '#src/rig/io.rig.js';
import {arr, first} from '#src/util/array.util.js';
import {coerce, define} from '#src/util/define.util.js';
import {inject, noop, tie} from '#src/util/function.util.js';
import {flop, pass, prune} from '#src/util/object.util.js';
import {
    isFail,
    isFunction,
    isLogger,
    isObject,
    isReadable,
    isStringFilled,
    isTrue,
    isWritable,
} from '#src/util/predicate.util.js';
import CP from 'node:child_process';
import FS from 'node:fs';
import OS from 'node:os';
import PATH from 'node:path';
import PROC from 'node:process';
import RL from 'node:readline/promises';
import UTIL from 'node:util';

const url = import.meta.url;

const fromCliOntoGiven = $ => {
    const subject = first($?.cliArgs);
    const slots = isObject($?.slots) ? $.slots : {};

    return subject ? {subject, ...slots} : slots;
};

const ontoGatedLogger = $ => (true === $?.verbose ? $.L : Object.freeze({...$?.L, debug: noop}));

const wireup = define(
    {
        name: 'wireup',
        url,
        schema: {
            L: isLogger,
            cwd: isStringFilled,
            homedir: isStringFilled,
            existsSync: isFunction,
            readFileSync: isFunction,
            join: isFunction,
            execFileSync: isFunction,
            createInterface: isFunction,
            stdin: isReadable,
            stdout: isWritable,
            verbose: coerce(isTrue),
        },
    },
    $ => {
        //

        const {E} = $;

        const write = createWrite($);
        if (isFail(write)) return flop(`${E.write}: Failed to initialize output`, write);

        const ask = createAsk($);
        if (isFail(ask)) return flop(`${E.ask}: Failed to initialize prompt`, ask);

        const L = ontoGatedLogger($);

        const withContext = tie(inject, {
            cwd: $.cwd,
            homedir: $.homedir,
            existsSync: $.existsSync,
            readFileSync: $.readFileSync,
            join: $.join,
            attempt: inject({L, execFileSync: $.execFileSync}, attempt),
            ask,
            write,
        });

        return pass({
            write,
            loadConfig: withContext(loadConfig),
            buildMessage: withContext(buildMessage),
            commitMessage: withContext(commitMessage),
            readLastCommit: withContext(readLastCommit),
        });
    },
);

const main = define(
    {
        name: 'main',
        url,
        schema: {
            L: isLogger,
            abort: isFunction,
            parseArgs: isFunction,
            argv: coerce(arr),
            cwd: isStringFilled,
            homedir: isStringFilled,
            existsSync: isFunction,
            readFileSync: isFunction,
            join: isFunction,
            execFileSync: isFunction,
            createInterface: isFunction,
            stdin: isReadable,
            stdout: isWritable,
            exit: isFunction,
        },
    },
    async $ => {
        //

        const {E, L, exit, abort} = $;

        const rCli = cli($);
        if (isFail(rCli)) {
            const outcome = flop(`${E.cli}: Failed to parse CLI arguments`, rCli);
            return abort({L, exit, verbose: false, outcome});
        }

        const overrides = rCli.pass;
        const {amend, build, dryRun: dryRunCli, config: configPath, help, force, verbose: verboseCli} = overrides;

        const rWired = wireup({...$, verbose: verboseCli});
        if (isFail(rWired)) return abort({L, exit, verbose: verboseCli, outcome: rWired});

        const {write, loadConfig, buildMessage, commitMessage, readLastCommit} = rWired.pass;

        if (help) {
            write(S_HELP);
            return pass(true);
        }

        const rConfig = loadConfig({configPath, overrides: {dryRun: dryRunCli, verbose: verboseCli}});
        if (isFail(rConfig)) {
            const outcome = flop(`${E.config}: Failed to load config`, rConfig);
            return abort({L, exit, verbose: verboseCli, outcome});
        }

        const config = rConfig.pass;
        const {dryRun, verbose} = config;

        const rPrev = amend ? readLastCommit({config}) : pass(null);
        if (isFail(rPrev)) {
            const outcome = flop(`${E.amend}: Failed to read previous commit`, rPrev);
            return abort({L, exit, verbose, outcome});
        }

        const prev = rPrev.pass;
        if (prev) {
            const preview = prev.body ? `${prev.head}\n\n${prev.body}` : prev.head;
            write(`\nPrevious commit:\n${preview}\n`);
        }

        const given = fromCliOntoGiven(overrides);
        const rMessage = await buildMessage({config, defaults: prev?.slots, force, given});
        if (SY_ABORT === rMessage.pass) return rMessage;

        if (isFail(rMessage)) {
            const outcome = flop(`${E.message}: Failed to build commit message`, rMessage);
            return abort({L, exit, verbose, outcome});
        }

        const {subject, body} = rMessage.pass;
        const rCommit = commitMessage({amend, build, dryRun, subject, body});
        if (isFail(rCommit)) return abort({L, exit, verbose, outcome: rCommit});

        return pass(true);
    },
);

// noinspection JSIgnoredPromiseFromCall
main({
    L: console,
    abort,
    parseArgs: UTIL.parseArgs,
    argv: PROC.argv.slice(2),
    cwd: PROC.cwd(),
    stdin: PROC.stdin,
    stdout: PROC.stdout,
    exit: PROC.exit,
    homedir: OS.homedir(),
    existsSync: FS.existsSync,
    readFileSync: FS.readFileSync,
    join: PATH.join,
    createInterface: RL.createInterface,
    execFileSync: CP.execFileSync,
});
