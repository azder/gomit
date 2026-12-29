import NT from 'node:test';
import NU from 'node:util';

const noop = () => void 1;

export const nodest = $ => {
    //

    const it = $?.it ?? NT.it;
    const inspect = $?.inspect ?? NU.inspect;

    const f = $ => ('string' === typeof $ ? $ : inspect($, {depth: null, breakLength: Infinity}));

    const each = (...$$) => {
        const test = $$.pop();
        const cases = $$.pop();
        const options = $$.pop();

        if ('function' !== typeof test) throw new TypeError('Bad test function');
        if (!Array.isArray(cases)) throw new TypeError('Bad test cases, array expected');

        const w = String(cases.length).length;
        const t = String(options?.tag ?? '').trim();

        for (const [i, row] of cases.entries()) {
            //

            const n = String(i + 1).padStart(w, '0');
            if (!Array.isArray(row)) {
                throw new TypeError(`Bad case ${n}, array expected.`);
            }

            const [result, ...args] = row;
            const tag = t && t + ' ';
            const name = [n + ': ', tag, f(result), ' <- ', f(args)].join('');

            it(name, options, () => test(...row));
        }
    };

    return {noop, each};
};
