import {RE_SLOT_SYNTAX, S_CLI_NAME} from '#src/core.const.js';
import {ontoPreview} from '#src/rig/message.rig.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {fail, flop, kv2k, kv2v, kvs2o, o2kvs, pass, prune} from '#src/util/object.util.js';
import {
    isEnumKey,
    isFail,
    isFunction,
    isNil,
    isNotNil,
    isObject,
    isObjectFilled,
    isRegExp,
    isStringFilled,
    isTrue,
} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

const validateSyntax = $ =>
    isNil($) ? pass(RE_SLOT_SYNTAX) : isRegExp($) ? pass($) : fail(`Syntax must be a RegExp, got ${str($)}`);

const validateMessageConfig = $ => {
    //

    if (!isObjectFilled($)) return fail('Config must be a non-empty object');
    if (!isStringFilled($.format)) return fail('Config "format" must be a non-empty string');
    if (!isObjectFilled($.slots)) return fail('Config "slots" must be a non-empty object');

    return pass($);
};

const formatArg = $ => (/[\s"'\\]/.test($) ? JSON.stringify($) : $);
const formatGitCommand = $ => `git ${$.map(formatArg).join(' ')}`;

export const rigCommitMessage = define(
    {
        name: 'commitMessage',
        url: import.meta.url,
        schema: {
            E: schema({commit: isStringFilled}),
            attempt: isFunction,
            write: isFunction,
            amend: coerce(isTrue),
            build: coerce(isTrue),
            dryRun: coerce(isTrue),
            subject: isStringFilled,
            body: coerce(trm),
        },
    },
    ({E, attempt, write, amend, build, dryRun, subject, body}) => {
        //

        const preview = ontoPreview({subject, body});

        if (build) {
            write({what: `${preview}\n`});
            return pass(true);
        }

        const flags = amend ? ['--amend'] : [];
        const msgArgs = body ? ['-m', subject, '-m', body] : ['-m', subject];
        const args = ['commit', ...flags, ...msgArgs];

        if (dryRun) {
            const command = formatGitCommand(args);
            const what = `\n[${S_CLI_NAME} dry run] ${command}\n\n${preview}\n`;
            write({what});
            return pass(true);
        }

        const rCommit = attempt({stdio: 'inherit', cmd: 'git', args});
        if (isFail(rCommit)) return flop(`${E.commit}: Git commit failed`, rCommit);

        return pass(true);
    },
);

const fromEntryOntoChoice = $ => {
    const key = kv2k($);
    const val = kv2v($);

    return isObject(val) ? {key, ...val} : {key, value: str(val)};
};

const renderSlotValue = $ => {
    //

    const {interpolate} = $ ?? {};
    const slots = $?.slots ?? {};
    const template = str($?.render);
    const syntax = $?.syntax;

    if (template) return interpolate({template, syntax, slots});

    return pass(str(slots.value ?? slots.key));
};

const escapeRegex = $ => str($).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const fromSlotOntoMatcher = $ => {
    const {interpolate} = $ ?? {};
    const name = str($?.name);
    const slot = $?.slot ?? {};
    const syntax = $?.syntax ?? RE_SLOT_SYNTAX;
    const {enum: $enum, pattern, render, optional} = slot;

    if (isObjectFilled($enum)) {
        const table = kvs2o(
            o2kvs($enum).map((kv, i) => {
                const rVal = renderSlotValue({interpolate, render, slots: fromEntryOntoChoice(kv), syntax});
                return [isFail(rVal) ? str(kv2k(kv)) : rVal.pass, String(i + 1)];
            }),
        );

        const alts = o2kvs(table)
            .map(kv2k)
            .sort((a, b) => b.length - a.length)
            .map(escapeRegex)
            .join('|');

        return {
            part: optional ? `(?:(?<${name}>${alts}))?` : `(?<${name}>${alts})`,
            extract: raw => (isEnumKey(table, raw) ? table[raw] : void 1),
        };
    }

    // Strip outer ^/$ anchors from slot pattern so it can match as an inner group of `format`
    const body = isRegExp(pattern) ? pattern.source.replace(/^\^|\$$/g, '') : '.*';
    const template = str(render);
    const wrapped = template ? escapeRegex(template).replace(syntax, `(?<${name}>${body})`) : `(?<${name}>${body})`;

    return {
        part: optional ? `(?:${wrapped})?` : wrapped,
        extract: raw => (isNotNil(raw) ? raw : void 1),
    };
};

const fromHeadOntoSlots = $ => {
    const {interpolate} = $ ?? {};
    const format = str($?.config?.format);
    const slots = $?.config?.slots ?? {};
    const syntax = $?.syntax ?? RE_SLOT_SYNTAX;
    const flags = syntax.flags.includes('g') ? syntax.flags : `${syntax.flags}g`;
    const rx = new RegExp(syntax.source, flags);

    const state = {cursor: 0, source: '^', extractors: {}};

    for (const match of format.matchAll(rx)) {
        const [token, name] = match;
        state.source += escapeRegex(format.slice(state.cursor, match.index));
        state.cursor = match.index + token.length;

        if (isEnumKey(slots, name) && !isEnumKey(state.extractors, name)) {
            const built = fromSlotOntoMatcher({interpolate, name, slot: slots[name], syntax});
            state.source += built.part;
            state.extractors[name] = built.extract;
        } else {
            state.source += escapeRegex(token);
        }
    }

    state.source += `${escapeRegex(format.slice(state.cursor))}$`;

    const hit = new RegExp(state.source, 'u').exec(str($?.head));
    if (!hit?.groups) return {};

    const pairs = [];
    for (const [name, extract] of o2kvs(state.extractors)) {
        const val = extract(hit.groups[name]);
        if (isNotNil(val)) pairs.push([name, val]);
    }

    return kvs2o(pairs);
};

export const rigReadLastCommit = define(
    {
        name: 'readLastCommit',
        url: import.meta.url,
        schema: {
            E: schema({read: isStringFilled}),
            attempt: isFunction,
            config: validateMessageConfig,
            interpolate: isFunction,
            syntax: validateSyntax,
        },
    },
    ({E, attempt, config, interpolate, syntax}) => {
        //

        const rLog = attempt({cmd: 'git', args: ['log', '-1', '--format=%s%x00%b'], encoding: 'utf8'});
        if (isFail(rLog)) return flop(`${E.read}: Failed to read previous commit`, rLog);

        const [head, body] = str(rLog.pass).split('\0').map(trm);

        return pass({
            head,
            body,
            slots: {
                ...fromHeadOntoSlots({head, config, interpolate, syntax}),
                ...prune({body: body && isEnumKey(config.slots, 'body') ? body : prune.SKIP}),
            },
        });
    },
);
