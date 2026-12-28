import {SY_ABORT} from '#src/core.const.js';
import {arr} from '#src/util/array.util.js';
import {coerce, define} from '#src/util/define.util.js';
import {pass, prune, toss} from '#src/util/object.util.js';
import {
    isFunction,
    isLogger,
    isObjectFilled,
    isReadable,
    isStringFilled,
    isWritable,
} from '#src/util/predicate.util.js';
import {str} from '#src/util/string.util.js';

const url = import.meta.url;

export const readFile = define(
    {
        name: 'readFile',
        url,
        schema: {
            L: isLogger,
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
        url,
        schema: {
            L: isLogger,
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

export const rigCreateAsk = define(
    {
        name: 'createAsk',
        url,
        schema: {
            createInterface: isFunction,
            stdin: isReadable,
            stdout: isWritable,
        },
    },
    ({E, createInterface, stdin: input, stdout: output}) =>
        async $ => {
            const prompt = str($?.prompt);
            const prefill = str($?.prefill);

            let rl;
            try {
                rl = createInterface({input, output});
                const pending = rl.question(prompt);
                if (isStringFilled(prefill)) rl.write(prefill);
                return pass(await pending);
            } catch (e) {
                if (isAbortError(e)) {
                    output.write('\n');
                    return pass(SY_ABORT);
                }

                return toss(`${E.aborted}: ${e.message}`, e);
            } finally {
                rl?.close();
            }
        },
);

export const rigCreateWrite = define(
    {
        name: 'createWrite',
        url,
        schema: {
            stdout: isWritable,
        },
    },
    ({stdout}) =>
        $ =>
            stdout.write(str($)),
);
