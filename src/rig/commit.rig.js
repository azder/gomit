import {INT_NOT_FOUND, RE_SLOT_SYNTAX, S_CLI_NAME, SY_ABORT, SY_INVALID, SY_SKIP} from '#src/core.const.js';
import {coerce, define, schema} from '#src/util/define.util.js';

import {tie} from '#src/util/function.util.js';
import {ontoInteger} from '#src/util/number.util.js';
import {bail, C, fail, flop, kv2k, kv2v, kvs2o, o2kvs, o2vs, obj, pass, prune} from '#src/util/object.util.js';
import {
    isBetween,
    isEnumKey,
    isFail,
    isFunction,
    isNil,
    isNotNil,
    isObject,
    isObjectFilled,
    isPassNil,
    isRegExp,
    isStringFilled,
    isTrue,
} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

export const ontoPreview = $ => [trm($?.subject), trm($?.body)].filter(Boolean).join('\n\n');

const validateSyntax = $ =>
    isNil($) ? pass(RE_SLOT_SYNTAX) : isRegExp($) ? pass($) : fail(`Syntax must be a RegExp, got ${str($)}`);

export const rigInterpolate = define(
    {
        name: 'interpolate',
        url: import.meta.url,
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

export const rigPickOption = define(
    {
        name: 'pickOption',
        url: import.meta.url,
        schema: {
            E: schema({
                ask: isStringFilled,
                choice: isStringFilled,
            }),
            ask: isFunction,
            write: isFunction,
            items: validateItems,
            optional: coerce(isTrue),
            prefill: coerce(trm),
        },
    },
    async ({E, ask, write, items, optional, prefill}) => {
        //

        const menu = `\n${items.map($ => $.line).join('\n')}\n`;
        write({what: menu});

        const prompt = optional ? 'Select option (Enter to skip): ' : 'Select option: ';
        const rChoice = await ask({prompt, prefill});
        if (isFail(rChoice)) return flop(`${E.ask}: Failed to read option selection`, rChoice);

        if (SY_ABORT === rChoice.pass) return rChoice;

        const s = trm(rChoice.pass);
        if (optional && !s) return pass(SY_SKIP);

        const n = ontoInteger(s);
        if (isBetween(1, items.length, n)) return pass(items[n - 1].choice);

        const found = items.find($ => s === $.choice.key || s === $.choice.value);
        if (found) return pass(found.choice);

        const fail = `Invalid selection "${s}", expected 1..${items.length} or option name`;
        return bail({pass: SY_INVALID, fail, slot: `${E.choice}: ${fail}`});
    },
);

const renderSlotValue = $ => {
    //

    const {interpolate} = $ ?? {};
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

const renderSlotOutcome = $ => {
    const rVal = renderSlotValue($);
    if (isFail(rVal)) return rVal;

    return pass({
        rendered: rVal.pass,
        answer: str($?.answer),
    });
};

const resolveEnumGiven = $ => {
    const {E, force, name, props, answer} = $ ?? {};
    const slot = $?.slot ?? {};

    const items = slot['enum'];
    const matched = matchEnumEntry({items, given: answer});
    const kvs = o2kvs(items);

    if (!matched && !force) {
        const list = formatAllowedChoices(items);
        const fail = `Invalid "${name}" choice "${answer}", expected 1..${kvs.length} or one of: ${list}`;
        return bail({pass: SY_INVALID, fail, slot: `${E.enum}: ${fail}`});
    }

    const foundIndex = matched ? kvs.findIndex(kv => kv2k(kv) === kv2k(matched)) : INT_NOT_FOUND;
    const found = INT_NOT_FOUND === foundIndex ? answer : String(foundIndex + 1);
    const choice = matched ? fromEntryOntoChoice(matched) : {key: answer, value: answer};

    return renderSlotOutcome({
        interpolate: $?.interpolate,
        render: slot.render,
        slots: {...choice, ...props},
        answer: found,
    });
};

const resolveEnumPrompt = async $ => {
    const {E, ask, write, name, props, prefill, pickOption, interpolate} = $ ?? {};
    const slot = $?.slot ?? {};

    write({what: `\nChoose ${name}:\n`});

    const items = slot['enum'];
    const rPicked = await pickOption({
        ask,
        write,
        items,
        optional: slot.optional,
        prefill,
    });

    if (isFail(rPicked)) return flop(`${E.pick}: Failed to pick "${name}"`, rPicked);
    if (SY_SKIP === rPicked.pass) return pass({rendered: slot.fallback, answer: ''});
    if (SY_ABORT === rPicked.pass) return rPicked;

    const foundIndex = o2kvs(items).findIndex(kv => kv2k(kv) === rPicked.pass.key);
    const answer = INT_NOT_FOUND === foundIndex ? '' : String(foundIndex + 1);

    return renderSlotOutcome({
        interpolate,
        render: slot.render,
        slots: {...rPicked.pass, ...props},
        answer,
    });
};

const resolveEnumSlot = async $ => {
    //

    const {E, interactive, name, props, given, prefill, pickOption, interpolate} = $ ?? {};
    const slot = $?.slot ?? {};

    if (isNil(given) && (isEnumKey(props, 'value') || isEnumKey(props, 'key'))) {
        const value = str(props.value ?? props.key);
        const {render} = slot;
        return renderSlotOutcome({
            interpolate,
            render,
            slots: {key: value, value, ...props},
            answer: '',
        });
    }

    if (isNotNil(given)) return resolveEnumGiven({...$, answer: given});
    if (interactive) return resolveEnumPrompt($);

    if (isStringFilled(prefill)) return resolveEnumGiven({...$, answer: prefill});

    const {fallback: rendered, optional} = slot;
    if (optional) return pass({rendered, answer: ''});

    const fail = `Missing required slot "${name}"`;
    return bail({pass: SY_INVALID, fail, slot: `${E.missing}: ${fail}`});
};

const readSlotText = async $ => {
    //

    if (isNotNil($?.given)) return pass($?.given);

    const {E, ask, interactive, name, prefill} = $ ?? {};
    const optional = isTrue($?.slot?.optional);

    if (!interactive) {
        if (isStringFilled(prefill)) return pass(prefill);
        if (optional) return pass(SY_SKIP);

        const fail = `Missing required slot "${name}"`;
        return bail({pass: SY_INVALID, fail, slot: `${E.missing}: ${fail}`});
    }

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

    const slot = $?.slot ?? {};

    const value = rText.pass;
    if (SY_SKIP === value) return pass({rendered: slot.fallback, answer: ''});

    const pattern = slot.pattern;
    const {force, interpolate} = $ ?? {};

    if (force || (isRegExp(pattern) && pattern.test(value))) {
        return renderSlotOutcome({
            interpolate,
            render: slot.render,
            slots: {value, ...($?.props ?? {})},
            answer: value,
        });
    }

    const {E, name} = $ ?? {};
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

export const rigResolveSlot = define(
    {
        name: 'resolveSlot',
        url: import.meta.url,
        schema: {
            E: schema({
                ask: isStringFilled,
                enum: isStringFilled,
                missing: isStringFilled,
                pattern: isStringFilled,
                pick: isStringFilled,
            }),
            ask: isFunction,
            force: coerce(isTrue),
            given: $ => pass(isNotNil($) ? trm($) : null),
            interpolate: isFunction,
            interactive: coerce(isTrue),
            name: isStringFilled,
            pickOption: isFunction,
            prefill: coerce(trm),
            props: coerce(obj),
            slot: validateNormalizedSlot,
            write: isFunction,
        },
    },
    // TODO: too small facade, maybe retire resolveSlot and promote the other two as rigs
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

export const rigResolveAllSlots = define(
    {
        name: 'resolveAllSlots',
        url: import.meta.url,
        schema: {
            E: schema({
                empty: isStringFilled,
                slot: isStringFilled,
            }),
            ask: isFunction,
            defaults: coerce(obj),
            force: coerce(isTrue),
            given: coerce(obj),
            interactive: coerce(isTrue),
            resolveSlot: isFunction,
            slots: isObjectFilled,
            write: isFunction,
        },
    },
    async $ => {
        //

        const {E, ask, defaults, force, given: $given, interactive, resolveSlot, slots, write} = $;
        const isGiven = tie(isEnumKey, $given);
        const isDefault = tie(isEnumKey, defaults);

        const answers = [];
        const rendered = [];

        for (const [name, slot] of o2kvs(slots)) {
            //

            const props = fromGivenOntoSlotProps(name, $given);
            const given = isGiven(name) ? $given[name] : null;
            const prefill = isDefault(name) ? str(defaults[name]) : '';
            const rSlot = await resolveSlot({ask, force, given, interactive, name, prefill, props, slot, write});

            if (isFail(rSlot)) return flop(`${E.slot}: Failed to resolve slot "${name}"`, rSlot);
            if (isPassNil(rSlot)) return fail(`${E.empty}: Empty outcome for slot "${name}"`);
            if (SY_ABORT === rSlot.pass) return rSlot;

            const {rendered: val, answer} = rSlot.pass;
            rendered.push([name, val]);
            answers.push([name, answer]);
        }

        return pass({slots: kvs2o(rendered), answers: kvs2o(answers)});
    },
);

export const rigBuildMessage = define(
    {
        name: 'buildMessage',
        url: import.meta.url,
        schema: {
            E: schema({
                empty: isStringFilled,
                format: isStringFilled,
                subject: isStringFilled,
            }),
            config: validateMessageConfig,
            defaults: coerce(obj),
            force: coerce(isTrue),
            given: coerce(obj),
            interactive: coerce(isTrue),
            interpolate: isFunction,
            resolveAllSlots: isFunction,
        },
    },
    async ({E, config, defaults, force, given, interactive, interpolate, resolveAllSlots}) => {
        //

        const {slots, format: template} = config;
        const rSlots = await resolveAllSlots({defaults, force, given, interactive, slots});
        if (isFail(rSlots) || SY_ABORT === rSlots.pass) return rSlots;
        if (isPassNil(rSlots)) return fail(`${E.empty}: Empty outcome from slot resolution`);

        const rSubject = interpolate({template, slots: rSlots.pass.slots});
        if (isFail(rSubject)) return flop(`${E.format}: Failed to format commit subject`, rSubject);

        const subject = trm(rSubject.pass);
        if (!subject) return fail(`${E.subject}: Commit subject cannot be empty`);

        const body = trm(rSlots?.pass?.slots?.body);
        return pass({subject, body, answers: rSlots.pass.answers});
    },
);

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

const escapeRegex = $ => str($).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const fromSlotOntoMatcher = $ => {
    const {interpolate} = $ ?? {};

    const name = str($?.name);
    const syntax = $?.syntax ?? RE_SLOT_SYNTAX;

    const slot = $?.slot ?? {};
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

    const syntax = $?.syntax ?? RE_SLOT_SYNTAX;
    const flags = syntax.flags.includes('g') ? syntax.flags : `${syntax.flags}g`;
    const rx = new RegExp(syntax.source, flags);

    const format = str($?.config?.format);
    const slots = $?.config?.slots ?? {};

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

const CONFIRMS = C({
    '': 'yes',
    y: 'yes',
    yes: 'yes',
    r: 'redo',
    redo: 'redo',
    n: 'cancel',
    no: 'cancel',
    c: 'cancel',
    cancel: 'cancel',
});

export const rigConfirmCommit = define(
    {
        name: 'confirmCommit',
        url: import.meta.url,
        schema: {
            E: schema({ask: isStringFilled}),
            ask: isFunction,
            write: isFunction,
            subject: isStringFilled,
            body: coerce(trm),
        },
    },
    async ({E, ask, write, subject, body}) => {
        //

        const preview = ontoPreview({subject, body});
        write({what: `\nCommit message:\n${preview}\n`});

        while (true) {
            const rAnswer = await ask({prompt: '\nCommit? [Y]es / [r]edo / [c]ancel: '});
            if (isFail(rAnswer)) return flop(`${E.ask}: Failed to read confirmation`, rAnswer);
            if (SY_ABORT === rAnswer.pass) return rAnswer;

            const raw = trm(rAnswer.pass);
            const key = raw.toLowerCase();

            if (!isEnumKey(CONFIRMS, key)) {
                const what = `Invalid confirmation "${raw}", expected y, r, or c.\n`;
                write({what});
                continue;
            }

            const action = CONFIRMS[key];
            if (CONFIRMS.cancel === action) {
                write({what: 'Aborted.\n'});
                return pass(SY_ABORT);
            }

            return pass(action);
        }
    },
);

export const rigDraftMessage = define(
    {
        name: 'draftMessage',
        url: import.meta.url,
        schema: {
            E: schema({confirm: isStringFilled}),
            buildMessage: isFunction,
            confirmCommit: isFunction,
            config: validateMessageConfig,
            defaults: coerce(obj),
            force: coerce(isTrue),
            given: coerce(obj),
            interactive: coerce(isTrue),
            needConfirm: coerce(isTrue),
        },
    },
    async ({E, buildMessage, confirmCommit, config, defaults, force, given, interactive, needConfirm}) => {
        //

        const state = {defaults, message: null};

        while (!state.message) {
            const rMessage = await buildMessage({config, defaults: state.defaults, force, given, interactive});
            if (isFail(rMessage) || SY_ABORT === rMessage.pass) return rMessage;

            if (!needConfirm) {
                state.message = rMessage.pass;
                break;
            }

            const {subject, body, answers} = rMessage.pass;
            const rConfirm = await confirmCommit({subject, body});
            if (SY_ABORT === rConfirm.pass) return rConfirm;
            if (isFail(rConfirm)) return flop(`${E.confirm}: Failed to confirm commit`, rConfirm);

            if (CONFIRMS.redo === rConfirm.pass) {
                state.defaults = answers;
                continue;
            }

            state.message = rMessage.pass;
        }

        return pass(state.message);
    },
);
