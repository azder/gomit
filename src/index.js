#!/usr/bin/env node

import {SY_ABORT} from '#src/core.const.js';
import {rigBoot} from '#src/rig/boot.rig.js';
import {rigAbort} from '#src/rig/cli.rig.js';
import {
    rigLoadConfig,
    rigNormalizePattern,
    rigNormalizeSlot,
    rigParseJson,
    rigReadJsonFile,
} from '#src/rig/conf.rig.js';
import {rigAsk, rigAttempt, rigReadFile, rigWrite} from '#src/rig/io.rig.js';
import {arr, first} from '#src/util/array.util.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {inject, noop} from '#src/util/function.util.js';
import {flop, pass} from '#src/util/object.util.js';
import {
    isFail,
    isFunction,
    isLogger,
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
import {rigCommitMessage, rigReadLastCommit} from '#src/rig/git.rig.js';
import {rigBuildMessage, rigConfirmCommit, rigDraftMessage} from '#src/rig/message.rig.js';
import {rigInterpolate, rigPickOption, rigResolveAllSlots, rigResolveSlot} from '#src/rig/slot.rig.js';

const wireUp = $ => {
    const c = {...$};
    const {error, warn, debug} = $?.L ?? {};

    // preliminary verbosity check before proper parseArgs, so we can have proper logging
    const v = arr($.argv).some($ => '-v' === $ || '--verbose' === $);
    c.L = Object.freeze({error, warn, debug: isTrue(v) ? debug : noop});

    c.abort = inject(c, rigAbort);
    c.ask = inject(c, rigAsk);
    c.attempt = inject(c, rigAttempt);
    c.buildMessage = inject(c, rigBuildMessage);
    c.commitMessage = inject(c, rigCommitMessage);
    c.confirmCommit = inject(c, rigConfirmCommit);
    c.draftMessage = inject(c, rigDraftMessage);
    c.interpolate = inject(c, rigInterpolate);
    c.loadConfig = inject(c, rigLoadConfig);
    c.normalizePattern = inject(c, rigNormalizePattern);
    c.normalizeSlot = inject(c, rigNormalizeSlot);
    c.parseJson = inject(c, rigParseJson);
    c.pickOption = inject(c, rigPickOption);
    c.readFile = inject(c, rigReadFile);
    c.readJsonFile = inject(c, rigReadJsonFile);
    c.readLastCommit = inject(c, rigReadLastCommit);
    c.resolveAllSlots = inject(c, rigResolveAllSlots);
    c.resolveSlot = inject(c, rigResolveSlot);
    c.write = inject(c, rigWrite);

    return c;
};

export const main = define(
    {
        name: 'main',
        url: import.meta.url,
        schema: {
            E: schema({message: isStringFilled}),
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

        const c = wireUp($) ?? {};
        const rBoot = await rigBoot(c);

        if (isFail(rBoot)) return rBoot;

        const boot = rBoot?.pass ?? {};
        if (boot.help) return pass(true);

        const {amend, build, force, interactive, yes} = boot?.overrides ?? {};

        const dryRun = boot?.config?.dryRun;
        const slots = boot.overrides?.slots ?? {};
        const subject = first(boot.overrides?.cliArgs);

        const rDraft = await c.draftMessage({
            config: boot?.config,
            defaults: boot?.prev?.slots,
            force: force,
            given: subject ? {subject, ...slots} : slots,
            interactive,
            needConfirm: interactive && !build && !dryRun && !yes && !force,
        });

        if (SY_ABORT === rDraft.pass) return rDraft;

        if (isFail(rDraft)) {
            const {E} = $;
            return c.abort({
                verbose: boot?.config?.verbose,
                outcome: flop(`${E.message}: Failed to build commit message`, rDraft),
            });
        }

        const d = rDraft?.pass ?? {};

        const rCommitMessage = c.commitMessage({amend, build, dryRun, subject: d.subject, body: d.body});
        if (isFail(rCommitMessage)) {
            return c.abort({
                verbose: boot?.config?.verbose,
                outcome: rCommitMessage,
            });
        }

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
