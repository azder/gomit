import {SY_ABORT} from '#src/core.const.js';
import {arr} from '#src/util/array.util.js';
import {coerce, define, schema} from '#src/util/define.util.js';
import {pass, prune, toss} from '#src/util/object.util.js';
import {isFunction, isObjectFilled, isReadable, isStringFilled, isWritable} from '#src/util/predicate.util.js';
import {str} from '#src/util/string.util.js';

export const rigReadFile = define(
    {
        name: 'readFile',
        url: import.meta.url,
        schema: {
            E: schema({read: isStringFilled}),
            logW: isFunction,
            readFileSync: isFunction,
            filePath: isStringFilled,
        },
    },
    ({E, logW, readFileSync, filePath}) => {
        try {
            return pass(readFileSync(filePath, 'utf8'));
        } catch (e) {
            const msg = `${E.read}: Failed to read ${filePath}: ${e.message}`;
            logW(msg);
            return toss(msg, e);
        }
    },
);

export const rigAttempt = define(
    {
        name: 'attempt',
        url: import.meta.url,
        schema: {
            E: schema({attempt: isStringFilled}),
            logW: isFunction,
            execFileSync: isFunction,
            cmd: isStringFilled,
            args: coerce(arr),
        },
    },
    ({E, logW, execFileSync, cmd, args, encoding, stdio}) => {
        try {
            const options = prune({
                encoding: encoding || prune.SKIP,
                stdio: stdio || prune.SKIP,
            });
            return pass(execFileSync(cmd, args, isObjectFilled(options) ? options : void 1));
        } catch (e) {
            const msg = `${E.attempt}: ${cmd} ${args.join(' ')} failed: ${e.message}`;
            logW(msg);
            return toss(msg, e);
        }
    },
);

const isAbortError = $ => 'ABORT_ERR' === $?.code || 'AbortError' === $?.name;

export const rigAsk = define(
    {
        name: 'ask',
        url: import.meta.url,
        schema: {
            E: schema({
                io: isStringFilled,
                question: isStringFilled,
            }),
            createInterface: isFunction,
            stdin: isReadable,
            stdout: isWritable,
            prompt: coerce(str),
            prefill: coerce(str),
        },
    },
    async ({E, createInterface, stdin: input, stdout: output, prompt, prefill}) => {
        let rl;
        try {
            rl = createInterface({input, output});

            try {
                const pending = rl.question(prompt);
                if (isStringFilled(prefill)) rl.write(prefill);
                return pass(await pending);
            } catch (e) {
                if (isAbortError(e)) {
                    output.write('\n');
                    return pass(SY_ABORT);
                }

                return toss(`${E.question}: ${e.message}`, e);
            } finally {
                rl?.close();
            }
        } catch (e) {
            return toss(`${E.io}: ${e.message}`, e);
        }
    },
);

export const rigWrite = define(
    {
        name: 'write',
        url: import.meta.url,
        schema: {
            stdout: isWritable,
            what: coerce(str),
        },
    },
    ({stdout, what}) => pass(stdout.write(what)),
);
