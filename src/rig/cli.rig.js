import {INT_NOT_FOUND, S_CLI_NAME, SY_INVALID} from '#src/core.const.js';
import {arr, first} from '#src/util/array.util.js';
import {ontoTrit} from '#src/util/boolean.util.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {bail, C, fail, kv2k, kv2v, kvs2o, o2kvs, pass, toss} from '#src/util/object.util.js';
import {isEnumKey, isFail, isFunction, isStringFilled, isTrue} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

const SUBCOMMANDS = C({
    amend: {amend: true, build: false},
    build: {amend: false, build: true},
});

const CLI_OPTIONS = C({
    config: {type: 'string', short: 'c', desc: 'Path to config file', arg: '<path>'},
    'dry-run': {type: 'boolean', desc: 'Preview commit message without committing'},
    force: {type: 'boolean', desc: 'Bypass slot validation checks'},
    help: {type: 'boolean', short: 'h', desc: 'Show this help message'},
    interactive: {type: 'boolean', short: 'i', desc: 'Prompt interactively (default: true, false for build)'},
    slot: {type: 'string', short: 's', multiple: true, desc: 'Set slot value', arg: '<name>=<value>'},
    verbose: {type: 'boolean', short: 'v', desc: 'Enable verbose logging'},
    yes: {type: 'boolean', short: 'y', desc: 'Skip confirmation prompt before committing'},
});

const fromOptionOntoDescription = $ => str(kv2v($).desc);

const fromOptionOntoFormatted = $ => {
    const key = kv2k($);
    const {short, arg} = kv2v($);
    const prefix = short ? `-${short}, ` : '    ';
    const suffix = arg ? ` ${arg}` : '';

    return `${prefix}--${key}${suffix}`;
};

const fromOptionsOntoFormatted = $ => {
    const entries = o2kvs($);
    const rows = entries.map(entry => [fromOptionOntoFormatted(entry), fromOptionOntoDescription(entry)]);
    const width = rows.reduce((max, [flag]) => Math.max(max, flag.length), 0);

    return rows.map(([flag, desc]) => `  ${flag.padEnd(width)}  ${desc}`).join('\n');
};

const fromSlotArgsOntoSlots = $ => {
    const pairs = [];

    for (const raw of arr($)) {
        //
        const text = str(raw);
        const eq = text.indexOf('=');
        const key = INT_NOT_FOUND === eq ? '' : trm(text.slice(0, eq));

        if (!key) return fail(`Invalid slot argument "${text}", expected <name>=<value>`);

        pairs.push([key, text.slice(eq + 1)]);
    }

    return pass(kvs2o(pairs));
};

export const S_HELP = `
Usage: ${S_CLI_NAME} [amend|build] [options] [subject]

Subcommands:
  amend             Amend the previous commit (prefills slots from HEAD)
  build             Assemble and print the commit message without committing

Options:
${fromOptionsOntoFormatted(CLI_OPTIONS)}

Flags --dry-run, --interactive, and --verbose also accept --no-<flag>.

Slots:
  Pass -s <name>=<value> (or -s <name>.<prop>=<value>) to prefill slot values in any order.
`.trimStart();

export const rigAbort = define(
    {
        name: 'abort',
        url: import.meta.url,
        schema: {
            E: schema({unknown: isStringFilled}),
            exit: isFunction,
            logE: isFunction,
            outcome: isFail,
            verbose: coerce(isTrue),
        },
    },
    ({E, logE, exit, outcome, verbose}) => {
        //

        const {pass, fail, stack} = outcome;
        const msg = trm(fail) || `${E.unknown}: Unknown error`;

        if (!verbose && SY_INVALID === pass) {
            logE(msg);
            exit(1);
            return outcome;
        }

        if (SY_INVALID === pass) logE(`${msg}\n`);

        const trace = arr(stack).join('\n  <- ') || msg;
        logE(trace);

        if (verbose && Error.isError(pass)) logE(`\n${pass.stack || pass}`);
        exit(1);

        return outcome;
    },
);

export const rigCli = define(
    {
        name: 'cli',
        url: import.meta.url,
        schema: schema({
            E: schema({
                args: isStringFilled,
                slot: isStringFilled,
            }),
            parseArgs: isFunction,
            argv: coerce(arr),
        }),
    },
    $ => {
        try {
            const {E, parseArgs, argv} = $;

            const {values: cliVals, positionals} = parseArgs({
                args: argv,
                strict: true,
                allowPositionals: true,
                allowNegative: true,
                options: CLI_OPTIONS,
            });

            const rSlots = fromSlotArgsOntoSlots(cliVals.slot);
            if (isFail(rSlots)) return bail({pass: SY_INVALID, fail: rSlots.fail, slot: `${E.slot}: ${rSlots.fail}`});

            const head = first(positionals);
            const subbed = isEnumKey(SUBCOMMANDS, head);
            const {amend, build} = subbed ? SUBCOMMANDS[head] : {amend: false, build: false};
            const interactive = ontoTrit(cliVals.interactive) ?? !build;

            return pass({
                amend,
                build,
                cliArgs: subbed ? positionals.slice(1) : positionals,
                config: trm(cliVals.config) || null,
                dryRun: ontoTrit(cliVals['dry-run']),
                force: Boolean(cliVals.force),
                help: Boolean(cliVals.help),
                interactive,
                slots: rSlots.pass,
                verbose: ontoTrit(cliVals.verbose),
                yes: Boolean(cliVals.yes),
            });
        } catch (e) {
            const {E} = $;
            const fail = e.message;

            const badParse = str(e?.code).startsWith('ERR_PARSE_ARGS_');
            if (badParse) return bail({pass: SY_INVALID, fail, slot: `${E.args}: ${fail}`});

            return toss(`${E.args}: ${fail}`, e);
        }
    },
);
