import {SY_ABORT} from '#src/core.const.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {C, fail, flop, obj, pass} from '#src/util/object.util.js';
import {
    isEnumKey,
    isFail,
    isFunction,
    isObjectFilled,
    isPassNil,
    isStringFilled,
    isTrue,
} from '#src/util/predicate.util.js';
import {trm} from '#src/util/string.util.js';

export const ontoPreview = $ => [trm($?.subject), trm($?.body)].filter(Boolean).join('\n\n');

const validateMessageConfig = $ => {
    //

    if (!isObjectFilled($)) return fail('Config must be a non-empty object');
    if (!isStringFilled($.format)) return fail('Config "format" must be a non-empty string');
    if (!isObjectFilled($.slots)) return fail('Config "slots" must be a non-empty object');

    return pass($);
};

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
