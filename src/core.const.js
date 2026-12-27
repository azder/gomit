import {C} from '#src/util/object.util.js';

export const S_CLI_NAME = 'gomit';
export const S_CONF_FILE = `.${S_CLI_NAME}.conf.json`;

export const INT_NOT_FOUND = -1;

export const SY_ABORT = Symbol.for(`${S_CLI_NAME}:abort`);
export const SY_INVALID = Symbol.for(`${S_CLI_NAME}:invalid`);
export const SY_SKIP = Symbol.for(`${S_CLI_NAME}:skip`);

export const RE_SLOT_SYNTAX = /\{\{([a-zA-Z0-9_.-]+)}}/g;

/** @type {gomit.ConfFile} */
export const DF_CONFIG = C({
    dryRun: false,
    verbose: false,
    format: '{{subject}}',
    slots: {
        subject: '^.{1,72}$',
        body: {pattern: '.*', optional: true},
    },
});
