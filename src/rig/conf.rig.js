import {DF_CONFIG, S_CONF_FILE} from '#src/core.const.js';
import {readFile} from '#src/rig/io.rig.js';
import {first, second} from '#src/util/array.util.js';
import {define} from '#src/util/define.util.js';
import {fail, flop, fromObjectOntoDecommented, kv2k, kv2v, kvs2o, o2kvs, pass, toss} from '#src/util/object.util.js';
import {
    isArray,
    isEnumKey,
    isFail,
    isFunction,
    isLogger,
    isNil,
    isNotNil,
    isObject,
    isObjectFilled,
    isPass,
    isString,
    isStringFilled,
} from '#src/util/predicate.util.js';
import {str, trm} from '#src/util/string.util.js';

const url = import.meta.url;

export const parseJson = define(
    {
        name: 'parseJson',
        url,
        schema: {
            L: isLogger,
            raw: isString,
            source: $ => pass(trm($) || '<input>'),
        },
    },
    ({E, logW, raw, source}) => {
        try {
            return pass(JSON.parse(raw));
        } catch (e) {
            const msg = `${E.parse}: Invalid JSON in ${source}: ${e.message}`;
            logW(msg);
            return toss(msg, e);
        }
    },
);

export const readJsonFile = define(
    {
        name: 'readJsonFile',
        url,
        schema: {
            L: isLogger,
            readFileSync: isFunction,
            filePath: isStringFilled,
        },
    },
    $ => {
        const {E, L, filePath} = $;

        const rRaw = readFile($);
        if (isFail(rRaw)) return flop(`${E.read}: Failed to read ${filePath}`, rRaw);

        const rJson = parseJson({L, raw: rRaw.pass, source: filePath});
        if (isPass(rJson)) return rJson;

        return flop(`${E.parse}: Failed to parse ${filePath}`, rJson);
    },
);

const isPatternTuple = $ => isArray($) || (isObject($) && isEnumKey($, '0'));

const validatePattern = $ => {
    //

    if (isStringFilled($)) return pass([$, '']);
    if (!isPatternTuple($)) return fail('Pattern must be a non-empty string or [source, flags] tuple');

    const source = first($);
    const flags = second($);

    if (!isStringFilled(source)) return fail('Pattern source must be a non-empty string');
    if (isStringFilled(flags)) return pass([source, flags]);
    if (isNotNil(flags)) return fail('Pattern flags must be a string');

    return pass([source, '']);
};

export const rigNormalizePattern = define(
    {
        name: 'normalizePattern',
        url,
        schema: {
            L: isLogger,
            pattern: validatePattern,
        },
    },
    ({E, logW, pattern}) => {
        const [source, flags] = pattern;

        try {
            return pass(new RegExp(source, flags));
        } catch (e) {
            const msg = `${E.pattern}: Invalid regex: ${e.message}`;
            logW(msg);
            return toss(msg, e);
        }
    },
);

const validateSlot = $ => {
    //

    const rShorthand = validatePattern($);
    if (isPass(rShorthand)) return pass({pattern: rShorthand.pass});

    if (isObjectFilled($?.enum)) return pass($);
    if (isNotNil($?.enum)) return fail('Slot enum must be a non-empty object or array');

    const rPattern = validatePattern($?.pattern);
    if (isFail(rPattern)) return flop('Invalid slot pattern', rPattern);

    return pass({...$, pattern: rPattern.pass});
};

export const rigNormalizeSlot = define(
    {
        name: 'normalizeSlot',
        url,
        schema: {
            L: isLogger,
            normalizePattern: isFunction,
            slot: validateSlot,
        },
    },
    ({E, L, normalizePattern, slot}) => {
        const normal = {
            enum: null,
            pattern: null,
            optional: true === slot.optional,
            render: isString(slot.render) ? slot.render : '',
            fallback: str(slot.fallback),
        };

        if (slot.enum) return pass({...normal, enum: slot.enum});

        const rPattern = normalizePattern({L, pattern: slot.pattern});
        if (isFail(rPattern)) return flop(`${E.pattern}: Invalid slot pattern`, rPattern);

        return pass({...normal, pattern: rPattern.pass});
    },
);

const validateOptionalPath = $ => {
    //

    if (isNil($)) return pass('');
    if (isStringFilled($)) return pass(trm($));

    return fail('Invalid configPath');
};

const validateOverrides = $ => {
    //

    if (isNil($)) return pass({});
    if (!isObject($)) return fail('Invalid overrides');

    const isDefined = entry => void 1 !== kv2v(entry);
    const defined = o2kvs($).filter(isDefined);

    return pass(kvs2o(defined));
};

export const rigLoadConfig = define(
    {
        name: 'loadConfig',
        url,
        schema: {
            L: isLogger,
            configPath: validateOptionalPath,
            cwd: isStringFilled,
            existsSync: isFunction,
            homedir: isStringFilled,
            join: isFunction,
            normalizeSlot: isFunction,
            readFileSync: isFunction,
            overrides: validateOverrides,
        },
    },
    ({E, L, cwd, homedir, existsSync, readFileSync, normalizeSlot, join, configPath, overrides}) => {
        const localPath = join(cwd, S_CONF_FILE);
        const globalPath = join(homedir, S_CONF_FILE);

        const filePath = configPath
            ? configPath
            : existsSync(localPath)
              ? localPath
              : existsSync(globalPath)
                ? globalPath
                : null;

        const rFile = null === filePath ? pass(DF_CONFIG) : readJsonFile({L, readFileSync, filePath});
        if (isFail(rFile)) return flop(`${E.load}: Failed to load config`, rFile);

        const clean = fromObjectOntoDecommented(rFile.pass);
        if (!isObject(clean)) return fail(`${E.schema}: Config root must be a JSON object`);

        const merged = {
            ...DF_CONFIG,
            ...clean,
            ...overrides,
        };

        if (!isStringFilled(merged.format)) return fail(`${E.schema}: Config "format" must be a non-empty string`);
        if (!isObjectFilled(merged.slots)) return fail(`${E.schema}: Config "slots" must be a non-empty object`);

        const normalized = o2kvs(merged.slots).map(entry => [kv2k(entry), normalizeSlot({L, slot: kv2v(entry)})]);

        const bad = normalized.find(entry => isFail(kv2v(entry)));
        if (bad) return flop(`${E.schema}: Invalid slot "${kv2k(bad)}"`, kv2v(bad));

        const slots = kvs2o(normalized.map(entry => [kv2k(entry), kv2v(entry).pass]));

        return pass({
            dryRun: true === merged.dryRun,
            verbose: true === merged.verbose,
            format: merged.format,
            slots,
        });
    },
);
