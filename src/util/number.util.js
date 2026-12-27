export const ontoInteger = $ => {
    const n = Number(String($ ?? '').trim());
    return Number.isInteger(n) ? n : NaN;
};

export const ontoNumber = $ => {
    const s = 'string' === typeof $ ? $.trim() : $;
    if ('' === s || null === s || void 1 === s || 'boolean' === typeof s) return NaN;

    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
};
