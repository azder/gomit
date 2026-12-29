import {rigCli, S_HELP} from '#src/rig/cli.rig.js';
import {ontoPreview} from '#src/rig/commit.rig.js';
import {arr} from '#src/util/array.util.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {flop, pass} from '#src/util/object.util.js';
import {isFail, isFunction, isStringFilled} from '#src/util/predicate.util.js';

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
