#!/usr/bin/env node

import {SY_ABORT} from '#src/core.const.js';
import {rigBoot} from '#src/rig/boot.rig.js';
import {rigAbort} from '#src/rig/cli.rig.js';
import {arr, first} from '#src/util/array.util.js';
import {coerce, define} from '#src/util/define.util.js';
import {inject} from '#src/util/function.util.js';
import {flop, pass} from '#src/util/object.util.js';
import {
    isFail,
    isFunction,
    isLogger,
    isObject,
    isReadable,
    isStringFilled,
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

export const main = define(
    {
        name: 'main',
        url,
        schema: {
            L: isLogger,
            argv: coerce(arr),
            createInterface: isFunction,
            cwd: isStringFilled,
            execFileSync: isFunction,
            existsSync: isFunction,
            exit: isFunction,
            homedir: isStringFilled,
            join: isFunction,
            parseArgs: isFunction,
            readFileSync: isFunction,
            stdin: isReadable,
            stdout: isWritable,
        },
    },
    async $ => {
        //

        const abort = inject($, rigAbort);
        const rSession = await rigBoot({...$, abort});
        if (isFail(rSession)) return rSession;

        const session = rSession.pass ?? {};
        if (session.help) return pass(true);

        const overrides = session.overrides ?? {};
        const {amend, build, force, interactive, yes} = overrides;
        const {dryRun, verbose} = session.config ?? {};
        const {commitMessage, draftMessage} = session.wired ?? {};

        const firstArg = first(overrides.cliArgs);
        const slots = isObject(overrides.slots) ? overrides?.slots : {};

        const rDraftMessage = await draftMessage({
            config: session.config,
            defaults: session.prev?.slots,
            force,
            given: firstArg ? {subject: firstArg, ...slots} : slots,
            interactive,
            needConfirm: interactive && !build && !dryRun && !yes && !force,
        });

        if (SY_ABORT === rDraftMessage.pass) return rDraftMessage;

        if (isFail(rDraftMessage)) {
            const {E} = $;
            const outcome = flop(`${E.message}: Failed to build commit message`, rDraftMessage);
            abort({verbose, outcome});
            return outcome;
        }

        const {subject, body} = rDraftMessage.pass;
        const rCommitMessage = commitMessage({amend, build, dryRun, subject, body});
        if (isFail(rCommitMessage)) return abort({verbose, outcome: rCommitMessage});

        return pass(true);
    },
);

// noinspection JSIgnoredPromiseFromCall
main({
    L: console,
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
