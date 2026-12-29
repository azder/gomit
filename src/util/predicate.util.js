export const isNil = $ => null === $ || void 1 === $;
export const isNotNil = $ => null !== $ && void 1 !== $;

export const isTrue = $ => true === $;
export const isFals = $ => false === $;
export const isVoid = $ => void 1 === $;
export const isTrit = $ => true === $ || false === $ || void 1 === $;
export const isKwit = $ => true === $ || false === $ || void 1 === $ || null === $;

export const isBoolean = $ => true === $ || false === $;
export const isFinite = $ => Number.isFinite($);
export const isInteger = $ => Number.isInteger($);
export const isString = $ => 'string' === typeof $;
export const isFunction = $ => 'function' === typeof $;
export const isThenable = $ => 'function' === typeof $?.then;
export const isPromise = $ => 'function' === typeof $?.then && $ instanceof Promise;
export const isArray = $ => Array.isArray($);
export const isObject = $ => null !== $ && 'object' === typeof $ && !Array.isArray($);
export const isRegExp = $ => $ instanceof RegExp;

export const isOutcome = $ => !!$ && Object.hasOwn($, 'pass') && Object.hasOwn($, 'fail');
export const isFail = $ => null !== $?.fail && void 1 !== $?.fail;
export const isPass = $ => null === $?.fail || void 1 === $?.fail;
export const isPassNil = $ => null === $?.pass || void 1 === $?.pass;
export const isPassNull = $ => null === $?.pass;
export const isPassVoid = $ => void 1 === $?.pass;

export const isEnumKey = (obj, key) => Boolean(obj) && Object.hasOwn(obj, key);
export const isEnumVal = (obj, val) => Boolean(obj) && Object.values(obj).includes(val);

export const isLogger = $ => isObject($) && isFunction($.debug) && isFunction($.warn) && isFunction($.error);

export const isReadable = $ => isFunction($?.read) && isFunction($?.on);
export const isWritable = $ => isFunction($?.write) && isFunction($?.end);

export const isStringFilled = $ => isString($) && Boolean(String($ ?? '').trim());
export const isStringEmpty = $ => '' === $;

export const isArrayFilled = $ => Array.isArray($) && 0 < $.length;
export const isArrayEmpty = $ => Array.isArray($) && 0 === $.length;

export const isObjectFilled = $ => isObject($) && 0 < Object.keys($).length;
export const isObjectEmpty = $ => isObject($) && 0 === Object.keys($).length;

export const isBetween = (min, max, $) => Number.isFinite($) && min <= $ && max >= $;

export const isShape = (shape, object) =>
    isObject(shape) &&
    isObject(object) &&
    Object.entries(shape).every(([k, predicate]) => isFunction(predicate) && predicate(object[k]));
