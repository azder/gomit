export const ontoTrit = $ => (true === $ || false === $ ? $ : void 1);
export const ontoKwit = $ => (true === $ || false === $ || null === $ ? $ : void 1);

export const fromFlagOntoTrit = $ => {
    //

    if (true === $ || false === $) return $;
    if (1 === $ || 0 === $) return Boolean($);
    if ('string' !== typeof $) return void 1;

    const s = $.trim().toLowerCase();
    if ('true' === s || 'on' === s || 'yes' === s || '1' === s) return true;
    if ('false' === s || 'off' === s || 'no' === s || '0' === s) return false;

    return void 1;
};
