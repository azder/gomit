export const arr = $ => (Array.isArray($) ? $ : []);

export const first = $ => $?.[0];
export const second = $ => $?.[1];
export const last = $ => (Array.isArray($) ? $.at(-1) : void 1);
