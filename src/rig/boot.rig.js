import {SY_ABORT} from '#src/core.const.js';
import {rigAbort, rigCli, S_HELP} from '#src/rig/cli.rig.js';
import {
    rigLoadConfig,
    rigNormalizePattern,
    rigNormalizeSlot,
    rigParseJson,
    rigReadJsonFile,
} from '#src/rig/conf.rig.js';
import {rigCommitMessage, rigReadLastCommit} from '#src/rig/git.rig.js';
import {rigAsk, rigAttempt, rigReadFile, rigWrite} from '#src/rig/io.rig.js';
import {ontoPreview, rigBuildMessage, rigConfirmCommit, rigDraftMessage} from '#src/rig/message.rig.js';
import {rigInterpolate, rigPickOption, rigResolveAllSlots, rigResolveSlot} from '#src/rig/slot.rig.js';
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

const bootCli = $ => {
    const {E, abort, verbose} = $;

    const rCli = rigCli($);
    if (isFail(rCli)) {
        const outcome = flop(`${E.cli}: Failed to parse CLI arguments`, rCli);
        return abort({verbose, outcome});
    }

    return rCli;
};

const bootConfig = $ => {
    const {E, abort, loadConfig, overrides} = $;
    const {dryRun, config: configPath, verbose} = overrides;

    const rConfig = loadConfig({configPath, overrides: {dryRun, verbose}});
    if (isFail(rConfig)) {
        const outcome = flop(`${E.config}: Failed to load config`, rConfig);
        return abort({verbose: verbose ?? $.verbose, outcome});
    }

    return rConfig;
};

const bootPrev = $ => {
    const {E, abort, config, overrides, readLastCommit, write} = $;

    if (!overrides.amend) return pass(null);

    const rPrev = readLastCommit({config});
    if (isFail(rPrev)) {
        const outcome = flop(`${E.amend}: Failed to read previous commit`, rPrev);
        return abort({verbose: config.verbose, outcome});
    }

    const prev = rPrev.pass;
    if (prev) {
        const subject = prev.head ?? prev.subject;
        const preview = ontoPreview({subject, body: prev.body});
        const what = `\nPrevious commit:\n${preview}\n`;
        write({what});
    }

    return pass(prev);
};

export const rigBoot = define(
    {
        name: 'boot',
        url: import.meta.url,
        schema: {
            E: schema({
                amend: isStringFilled,
                cli: isStringFilled,
                config: isStringFilled,
            }),
            abort: isFunction,
            argv: coerce(arr),
            loadConfig: isFunction,
            parseArgs: isFunction,
            readLastCommit: isFunction,
            write: isFunction,
        },
    },
    $ => {
        //

        const verbose = arr($.argv).some($ => '-v' === $ || '--verbose' === $);

        const rCli = bootCli({...$, verbose});
        if (isFail(rCli)) return rCli;

        const overrides = rCli.pass;
        if (overrides.help) {
            $.write({what: S_HELP});
            return pass({help: true});
        }

        const rConfig = bootConfig({...$, verbose, overrides});
        if (isFail(rConfig)) return rConfig;

        const config = rConfig.pass;
        const rPrev = bootPrev({...$, config, overrides});
        if (isFail(rPrev)) return rPrev;

        return pass({help: false, config, overrides, prev: rPrev.pass});
    },
);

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
