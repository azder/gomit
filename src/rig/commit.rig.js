import {RE_SLOT_SYNTAX, S_CLI_NAME, SY_ABORT, SY_INVALID, SY_SKIP} from '#src/core.const.js';
import {bail, fail, flop, kvs2o, kv2k, kv2v, o2kvs, o2vs, obj, pass, prune} from '#src/util/object.util.js';

import {coerce, define} from '#src/util/define.util.js';
import {tie} from '#src/util/function.util.js';
import {ontoInteger} from '#src/util/number.util.js';
import {
    isBetween,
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

const url = import.meta.url;

const validateSyntax = $ =>
    isNil($) ? pass(RE_SLOT_SYNTAX) : isRegExp($) ? pass($) : fail(`Syntax must be a RegExp, got ${str($)}`);

export const interpolate = define(
    {
        name: 'interpolate',
        url,
        schema: {
            template: isStringFilled,
            syntax: validateSyntax,
            slots: isObjectFilled,
        },
    },
    ({template, syntax, slots}) => {
        const isMatched = tie(isEnumKey, slots);
        const replacer = (match, key) => (isMatched(key) ? str(slots[key]) : match);

        return pass(template.replace(syntax, replacer));
    },
);

const fromEntryOntoLabel = $ => {
    //

    const val = kv2v($);
    if (!isObject(val)) return str(val);

    const key = kv2k($);
    const details = o2vs(val).filter(isStringFilled).join(' — ');

    return [key, details].filter(Boolean).join(': ');
};

const fromEntryOntoChoice = $ => {
    const key = kv2k($);
    const val = kv2v($);

    return isObject(val) ? {key, ...val} : {key, value: str(val)};
};

const formatChoiceLine = $ => {
    //

    const width = ontoInteger($?.width) || 0;
    const index = ontoInteger($?.index) || 0;
    const label = str($?.label);

    const ordinal = str(index + 1).padStart(width, ' ');

    return `  ${ordinal}) ${label}`;
};

const validateItems = $ => {
    //

    if (!isObjectFilled($)) return fail('Items must be a non-empty object');

    const entries = o2kvs($);
    const width = String(entries.length).length;

    return pass(
        entries.map((entry, index) => ({
            line: formatChoiceLine({width, label: fromEntryOntoLabel(entry), index}),
            choice: fromEntryOntoChoice(entry),
        })),
    );
};

export const pickOption = define(
    {
        name: 'pickOption',
        url,
        schema: {
            ask: isFunction,
            write: isFunction,
            items: validateItems,
            optional: coerce(isTrue),
            prefill: coerce(trm),
        },
    },
    async ({E, ask, write, items, optional, prefill}) => {
        //

        const menu = items.map($ => $.line).join('\n');
        write(`\n${menu}\n`);

        const prompt = optional ? 'Select number (Enter to skip): ' : 'Select number: ';
        const rChoice = await ask({prompt, prefill});
        if (isFail(rChoice)) return flop(`${E.ask}: Failed to read option selection`, rChoice);

        if (SY_ABORT === rChoice.pass) return rChoice;

        const raw = trm(rChoice.pass);
        if (optional && !raw) return pass(SY_SKIP);

        const num = ontoInteger(raw);
        if (isBetween(1, items.length, num)) return pass(items[num - 1].choice);

        const fail = `Invalid selection "${raw}", expected 1..${items.length}`;
        return bail({pass: SY_INVALID, fail, slot: `${E.choice}: ${fail}`});
    },
);

const renderSlotValue = $ => {
    //

    const slots = $?.slots ?? {};
    const template = str($?.render);
    const syntax = $?.syntax;

    if (template) return interpolate({template, syntax, slots});

    return pass(str(slots.value ?? slots.key));
};

const isIndexedEnumEntries = $ =>
    $.every((kv, i) => {
        const [k, v] = kv ?? [];
        return String(i) === k && !isObject(v);
    });

const formatAllowedChoices = items => {
    const kvs = o2kvs(items);
    const pick = isIndexedEnumEntries(kvs) ? kv2v : kv2k;

    return kvs.map($ => str(pick($))).join(', ');
};

const matchEnumEntry = $ => {
    const {given, items} = $ ?? {};
    const kvs = o2kvs(items);

    const int = ontoInteger(given);
    if (isBetween(1, kvs.length, int)) return kvs[int - 1];

    if (isIndexedEnumEntries(kvs)) return kvs.find(kv => given === str(kv2v(kv)));
    if (isEnumKey(items, given)) return [given, items[given]];

    return void 1;
};

const resolveEnumSlot = async $ => {
    //

    const {E, force, name, props, given, prefill} = $ ?? {};
    const {enum: items, render} = $?.slot ?? {};

    if (isNil(given) && (isEnumKey(props, 'value') || isEnumKey(props, 'key'))) {
        const val = str(props.value ?? props.key);
        return renderSlotValue({render, slots: {key: val, value: val, ...props}});
    }

    if (isNotNil(given)) {
        //
        const matched = matchEnumEntry({items, given});

        if (!matched && !force) {
            const n = o2kvs(items).length;
            const list = formatAllowedChoices(items);
            const fail = `Invalid "${name}" choice "${given}", expected 1..${n} or one of: ${list}`;
            return bail({pass: SY_INVALID, fail, slot: `${E.enum}: ${fail}`});
        }

        const fallback = matched ? fromEntryOntoChoice(matched) : {key: given, value: given};
        return renderSlotValue({render, slots: {...fallback, ...props}});
    } // given

    const {ask, write} = $ ?? {};
    const {fallback, optional} = $?.slot ?? {};

    write(`\nChoose ${name}:\n`);

    const rPicked = await pickOption({ask, write, items, optional, prefill});
    if (isFail(rPicked)) return flop(`${E.pick}: Failed to pick "${name}"`, rPicked);

    if (SY_ABORT === rPicked.pass) return rPicked;
    if (SY_SKIP === rPicked.pass) return pass(fallback);

    return renderSlotValue({render, slots: {...rPicked.pass, ...props}});
};

const readSlotText = async $ => {
    //

    if (isNotNil($?.given)) return pass($?.given);

    const {E, ask, name, prefill} = $ ?? {};

    const optional = isTrue($?.slot?.optional);
    const prompt = optional ? `\n${name} (Enter to skip): ` : `\n${name}: `;

    const rInput = await ask({prompt, prefill});
    if (isFail(rInput)) return flop(`${E.ask}: Failed to read "${name}"`, rInput);

    if (SY_ABORT === rInput.pass) return rInput;

    const text = trm(rInput.pass);
    if (optional && !text) return pass(SY_SKIP);

    return pass(text);
};

const resolvePatternSlot = async $ => {
    //

    const rText = await readSlotText($);
    if (isFail(rText) || SY_ABORT === rText.pass) return rText;

    const value = rText.pass;
    if (SY_SKIP === value) return pass($?.slot?.fallback);

    const {force, name, props, slot} = $ ?? {};
    const {pattern, render} = slot ?? {};
    if (force || pattern.test(value)) return renderSlotValue({render, slots: {value, ...props}});

    const {E} = $ ?? {};
    const fail = `Invalid "${name}" value "${value}", must match ${pattern}`;
    return bail({pass: SY_INVALID, fail, slot: `${E.pattern}: ${fail}`});
};

const validateNormalizedSlot = $ => {
    //

    if (!isObjectFilled($)) return fail('Slot must be a non-empty object');

    const base = {
        enum: null,
        pattern: null,
        optional: true === $.optional,
        render: str($.render),
        fallback: str($.fallback),
    };

    if (isObjectFilled($.enum)) return pass({...base, enum: $.enum});
    if (isRegExp($.pattern)) return pass({...base, pattern: $.pattern});

    return fail('Slot must have a non-empty enum or RegExp pattern');
};

export const resolveSlot = define(
    {
        name: 'resolveSlot',
        url,
        schema: {
            ask: isFunction,
            force: coerce(isTrue),
            given: $ => pass(isNotNil($) ? trm($) : null),
            name: isStringFilled,
            prefill: coerce(trm),
            props: coerce(obj),
            slot: validateNormalizedSlot,
            write: isFunction,
        },
    },
    async $ => (isObjectFilled($.slot.enum) ? resolveEnumSlot($) : resolvePatternSlot($)),
);

const validateMessageConfig = $ => {
    //

    if (!isObjectFilled($)) return fail('Config must be a non-empty object');
    if (!isStringFilled($.format)) return fail('Config "format" must be a non-empty string');
    if (!isObjectFilled($.slots)) return fail('Config "slots" must be a non-empty object');

    return pass($);
};

const fromGivenOntoSlotProps = (name, given) => {
    const prefix = `${name}.`;
    const entries = o2kvs(given)
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => [k.slice(prefix.length), str(v)]);

    return kvs2o(entries);
};

const resolveAllSlots = async $ => {
    //

    const {E, ask, force, write, slots, given: $given, defaults} = $ ?? {};
    const pairs = [];
    const isGiven = tie(isEnumKey, $given);
    const isDefault = tie(isEnumKey, defaults);

    for (const [name, slot] of o2kvs(slots)) {
        //

        const props = fromGivenOntoSlotProps(name, $given);
        const given = isGiven(name) ? $given[name] : null;
        const prefill = isDefault(name) ? str(defaults[name]) : '';
        const rSlot = await resolveSlot({ask, force, write, name, props, slot, given, prefill});

        if (isFail(rSlot)) return flop(`${E.slot}: Failed to resolve slot "${name}"`, rSlot);
        if (SY_ABORT === rSlot.pass) return rSlot;

        pairs.push([name, rSlot.pass]);
    }

    return pass(kvs2o(pairs));
};

export const buildMessage = define(
    {
        name: 'buildMessage',
        url,
        schema: {
            ask: isFunction,
            config: validateMessageConfig,
            defaults: coerce(obj),
            force: coerce(isTrue),
            given: coerce(obj),
            write: isFunction,
        },
    },
    async ({E, ask, force, defaults, write, config, given}) => {
        //

        const {slots, format: template} = config;
        const rSlots = await resolveAllSlots({E, ask, force, defaults, write, slots, given});
        if (isFail(rSlots) || SY_ABORT === rSlots.pass) return rSlots;

        const rSubject = interpolate({template, slots: rSlots.pass});
        if (isFail(rSubject)) return flop(`${E.format}: Failed to format commit subject`, rSubject);

        const subject = trm(rSubject.pass);
        if (!subject) return fail(`${E.subject}: Commit subject cannot be empty`);

        const body = trm(rSlots.pass.body);

        return pass({subject, body});
    },
);

const formatArg = $ => (/[\s"'\\]/.test($) ? JSON.stringify($) : $);
const formatGitCommand = $ => `git ${$.map(formatArg).join(' ')}`;

export const commitMessage = define(
    {
        name: 'commitMessage',
        url,
        schema: {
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

        const preview = body ? `${subject}\n\n${body}` : subject;

        if (build) {
            write(`${preview}\n`);
            return pass(true);
        }

        const flags = amend ? ['--amend'] : [];
        const msgArgs = body ? ['-m', subject, '-m', body] : ['-m', subject];
        const args = ['commit', ...flags, ...msgArgs];

        if (dryRun) {
            write(`\n[${S_CLI_NAME} dry run] ${formatGitCommand(args)}\n\n${preview}\n`);
            return pass(true);
        }

        const rCommit = attempt({stdio: 'inherit', cmd: 'git', args});
        if (isFail(rCommit)) return flop(`${E.commit}: Git commit failed`, rCommit);

        return pass(true);
    },
);

const escapeRegex = $ => str($).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const fromSlotOntoMatcher = $ => {
    const name = str($?.name);
    const slot = $?.slot ?? {};
    const syntax = $?.syntax ?? RE_SLOT_SYNTAX;
    const {enum: items, pattern, render, optional} = slot;

    if (isObjectFilled(items)) {
        const table = kvs2o(
            o2kvs(items).map((kv, i) => {
                const rVal = renderSlotValue({render, slots: fromEntryOntoChoice(kv), syntax});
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
            const built = fromSlotOntoMatcher({name, slot: slots[name], syntax});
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

export const readLastCommit = define(
    {
        name: 'readLastCommit',
        url,
        schema: {
            attempt: isFunction,
            config: validateMessageConfig,
            syntax: validateSyntax,
        },
    },
    ({E, attempt, config, syntax}) => {
        //

        const rLog = attempt({cmd: 'git', args: ['log', '-1', '--format=%s%x00%b'], encoding: 'utf8'});
        if (isFail(rLog)) return flop(`${E.read}: Failed to read previous commit`, rLog);

        const [head, body] = str(rLog.pass).split('\0').map(trm);

        return pass({
            head,
            body,
            slots: {
                ...fromHeadOntoSlots({head, config, syntax}),
                ...prune({body: body && isEnumKey(config.slots, 'body') ? body : prune.SKIP}),
            },
        });
    },
);
