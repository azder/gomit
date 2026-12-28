import {rigCli, S_HELP} from '#src/rig/cli.rig.js';
import {
    ontoPreview,
    rigBuildMessage,
    rigCommitMessage,
    rigConfirmCommit,
    rigDraftMessage,
    rigReadLastCommit,
    rigResolveAllSlots,
} from '#src/rig/commit.rig.js';
import {rigLoadConfig} from '#src/rig/conf.rig.js';
import {rigAttempt, rigCreateAsk, rigCreateWrite} from '#src/rig/io.rig.js';
import {arr} from '#src/util/array.util.js';
import {coerce, define} from '#src/util/define.util.js';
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

const url = import.meta.url;

export const rigWireUp = define(
    {
        name: 'wireUp',
        url,
        schema: {
            L: isLogger,
            createInterface: isFunction,
            cwd: isStringFilled,
            execFileSync: isFunction,
            existsSync: isFunction,
            homedir: isStringFilled,
            join: isFunction,
            readFileSync: isFunction,
            stdin: isReadable,
            stdout: isWritable,
            verbose: coerce(isTrue),
        },
    },
    $ => {
        //

        const {E} = $;

        const write = rigCreateWrite($);
        if (isFail(write)) return flop(`${E.write}: Failed to initialize output`, write);

        const ask = rigCreateAsk($);
        if (isFail(ask)) return flop(`${E.ask}: Failed to initialize prompt`, ask);

        const {error, warn, debug} = $?.L ?? {};
        const context = {
            L: Object.freeze({error, warn, debug: isTrue($?.verbose) ? debug : noop}),
            cwd: $.cwd,
            homedir: $.homedir,
            existsSync: $.existsSync,
            execFileSync: $.execFileSync,
            join: $.join,
            readFileSync: $.readFileSync,
            ask,
            write,
        };

        context.attempt = inject(context, rigAttempt);
        context.resolveAllSlots = inject(context, rigResolveAllSlots);
        context.buildMessage = inject(context, rigBuildMessage);
        context.confirmCommit = inject(context, rigConfirmCommit);

        return pass({
            write,
            buildMessage: context.buildMessage,
            commitMessage: inject(context, rigCommitMessage),
            confirmCommit: context.confirmCommit,
            draftMessage: inject(context, rigDraftMessage),
            loadConfig: inject(context, rigLoadConfig),
            readLastCommit: inject(context, rigReadLastCommit),
        });
    },
);

const bootCli = $ => {
    const {E, abort} = $;

    const rCli = rigCli($);
    if (isFail(rCli)) {
        const outcome = flop(`${E.cli}: Failed to parse CLI arguments`, rCli);
        const verbose = $.verbose;
        return abort({verbose, outcome});
    }

    const overrides = rCli.pass;
    const outcome = rigWireUp({...$, verbose: overrides.verbose});
    if (isFail(outcome)) {
        const verbose = overrides.verbose ?? $.verbose;
        return abort({verbose, outcome});
    }

    return pass({overrides, wired: outcome.pass});
};

const bootConfig = $ => {
    const {E, abort, wired} = $ ?? {};
    const {dryRun, config: configPath, verbose} = $?.overrides ?? {};

    const rConfig = wired.loadConfig({configPath, overrides: {dryRun, verbose}});
    if (isFail(rConfig)) {
        const outcome = flop(`${E.config}: Failed to load config`, rConfig);
        return abort({verbose: verbose ?? $?.verbose, outcome});
    }

    return rConfig;
};

const bootPrev = $ => {
    const {E, abort, config, overrides, wired} = $;

    if (!overrides.amend) return pass(null);

    const rPrev = wired.readLastCommit({config});
    if (isFail(rPrev)) {
        const outcome = flop(`${E.amend}: Failed to read previous commit`, rPrev);
        return abort({verbose: config.verbose, outcome});
    }

    const prev = rPrev.pass;
    if (prev) {
        const subject = prev.head ?? prev.subject;
        const preview = ontoPreview({subject, body: prev.body});
        wired.write(`\nPrevious commit:\n${preview}\n`);
    }

    return pass(prev);
};

export const rigBoot = define(
    {
        name: 'boot',
        url,
        schema: {
            L: isLogger,
            abort: isFunction,
            argv: coerce(arr),
            createInterface: isFunction,
            cwd: isStringFilled,
            execFileSync: isFunction,
            existsSync: isFunction,
            homedir: isStringFilled,
            join: isFunction,
            parseArgs: isFunction,
            readFileSync: isFunction,
            stdin: isReadable,
            stdout: isWritable,
        },
    },
    $ => {
        //

        const verbose = arr($.argv).some($ => '-v' === $ || '--verbose' === $);

        const rCli = bootCli({...$, verbose});
        if (isFail(rCli)) return rCli;

        const {overrides, wired} = rCli.pass;
        if (overrides.help) {
            wired.write(S_HELP);
            return pass({help: true});
        }

        const rConfig = bootConfig({...$, verbose, overrides, wired});
        if (isFail(rConfig)) return rConfig;

        const config = rConfig.pass;
        const rPrev = bootPrev({...$, config, overrides, wired});
        if (isFail(rPrev)) return rPrev;

        return pass({help: false, config, overrides, prev: rPrev.pass, wired});
    },
);
