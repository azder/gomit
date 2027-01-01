import {nodest} from '#src/nodest.js';
import {schema} from '#src/util/define.util.js';
import assert from 'node:assert/strict';
import {describe} from 'node:test';

const {t, MT} = nodest();

const ES = 'define.util.js schema';

const SY_TAG = Symbol('tag');

const SPEC = Object.freeze({
    isStr: Object.freeze($ => 'string' === typeof $ && Boolean($.trim())),
    trimPass: Object.freeze($ =>
        'string' === typeof $ ? {pass: $.trim(), fail: null} : {pass: null, fail: 'Not a string'},
    ),
});

describe('function schema', () => {
    t('exists', () => void assert.equal(typeof schema, 'function'));

    t('supports symbol keys in schema spec via o2kves', () => {
        const validate = schema({[SY_TAG]: SPEC.isStr});

        assert.deepEqual(validate({[SY_TAG]: 'ok'}), {pass: {[SY_TAG]: 'ok'}, fail: null});
        assert.deepEqual(validate(MT.object), {pass: null, fail: 'Symbol(tag)'});
    });

    t('leaves omitted keys absent if predicate returns true', () => {
        const validate = schema({opt: () => true});

        assert.deepEqual(validate(MT.object), {pass: MT.object, fail: null});
    });

    t(
        'returns fail outcome with E.value if input is not a plain object',
        [
            [`${ES} E.value: Expected an object`, null],
            [`${ES} E.value: Expected an object`, void 1],
            [`${ES} E.value: Expected an object`, 'str'],
            [`${ES} E.value: Expected an object`, 123],
            [`${ES} E.value: Expected an object`, MT.array],
        ],
        (result, options) => {
            const validate = schema({name: SPEC.isStr});
            const actual = validate(options);

            assert.equal(actual.pass, null);
            assert.equal(actual.fail.endsWith(result), true);
        },
    );

    t(
        'validates predicates, normalizers, static outcomes, and nested schemas',
        [
            [
                {pass: {name: 'gomit', dryRun: false, extra: 1}, fail: null},
                {name: SPEC.trimPass, dryRun: {pass: false, fail: null}},
                {name: '  gomit  ', extra: 1},
            ],
            [{pass: {user: {role: 'admin'}}, fail: null}, {user: schema({role: SPEC.isStr})}, {user: {role: 'admin'}}],
            [
                {pass: null, fail: 'name, count'},
                {name: SPEC.isStr, count: $ => Number.isInteger($)},
                {name: '   ', count: 'nan'},
            ],
            [
                {pass: null, fail: 'name: Not a string, user: role'},
                {name: SPEC.trimPass, user: schema({role: SPEC.isStr})},
                {name: 42, user: {role: ''}},
            ],
            [{pass: null, fail: 'locked: Disabled'}, {locked: {pass: null, fail: 'Disabled'}}, {locked: true}],
        ],
        (result, options, context) => assert.deepEqual(schema(options)(context), result),
    );
});
