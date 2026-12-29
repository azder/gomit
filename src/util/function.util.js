import {fail, obj} from '#src/util/object.util.js';

export const noop = _ => void 1;

export const poop = $ => fail($ ?? '<failed>');
export const todo = $ => fail($ ?? '<unimplemented>');

export const tie = ($, ...$$) => {
    //

    if ('function' === typeof $) return $.bind(null, ...$$);

    const e = new TypeError(tie.name + ': invalid function');
    return void console.error('<tie>', $, ...$$, e);
};

export const inject = (...$$) => {
    //

    const fn = $$[1];

    if ('function' !== typeof fn) {
        const e = new TypeError(inject.name + ': invalid function');
        return void console.error('<inject>', ...$$, e);
    }

    let fallback;
    try {
        fallback = obj($$[0]);
    } catch (e) {
        return void console.error('<inject>', ...$$, e);
    }

    return (...$$) => {
        let arg;
        try {
            arg = {...fallback, ...obj($$[0])};
        } catch (e) {
            console.error('<inject>', ...$$, e);
        }

        return arg ? fn(arg, ...$$) : fn(...$$);
    };
};

export const ident = $ => $;
export const konst = $ => _ => $;
