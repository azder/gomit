import {INT_NOT_FOUND, RE_SLOT_SYNTAX, SY_ABORT, SY_INVALID, SY_SKIP} from '#src/core.const.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {tie} from '#src/util/function.util.js';
import {ontoInteger} from '#src/util/number.util.js';
import {bail, fail, flop, kv2k, kv2v, kvs2o, o2kvs, o2vs, obj, pass} from '#src/util/object.util.js';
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

    const {E, interactive, name, props, given, prefill, interpolate} = $ ?? {};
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
