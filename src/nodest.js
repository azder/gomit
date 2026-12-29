import NT from 'node:test';
import NU from 'node:util';

const noop = () => void 1;

export const nodest = $ => {
    //

    const it = $?.it ?? NT.it;
    const inspect = $?.inspect ?? NU.inspect;

    const f = $ => ('string' === typeof $ ? $ : inspect($, {depth: null, breakLength: Infinity}));

    const each = (...$$) => {
        //

        const test = $$.pop();
        if ('function' !== typeof test) throw new TypeError('Bad test function');

        const cases = $$.pop();
        if (!Array.isArray(cases)) throw new TypeError('Bad test cases, array expected');

        const tail = $$.pop();
        // options
        const o = ('string' === typeof tail ? {tag: tail} : tail) ?? {};

        const head = $$.pop();
        // tag
        const t = String(('string' === typeof head ? head : o?.tag) ?? '').trim();

        const w = String(cases.length).length;

        for (const [i, row] of cases.entries()) {
            //

            const n = String(i + 1).padStart(w, '0');
            if (!Array.isArray(row)) {
                throw new TypeError(`Bad case ${n}, array expected.`);
            }

            const [result, ...args] = row;

            const ordinal = n + ': ';
            const tag = t && t + ' ';
            const name = [ordinal, tag, f(result), ' <- ', f(args)].join('');

            it(name, o, () => test(...row));
        }
    };

    return {noop, each};
};
