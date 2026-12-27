import {S_CLI_NAME} from '#src/core.const.js';

export const str = $ => String($ ?? '');
export const trm = $ => String($ ?? '').trim();

export const ftag = $ => {
    const tag = trm($);
    return tag ? `[${S_CLI_NAME}][${tag}]` : `[${S_CLI_NAME}]`;
};

export const etag = $ => {
    const object = Object.create(null);

    const file = str($).split(/[\\/]/).pop();
    const get = (_, prop) => `[${String(prop)} @ ${file}]`;

    return new Proxy(object, {get});
};
