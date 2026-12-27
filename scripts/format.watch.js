#!/usr/bin/env node

import {execSync} from 'node:child_process';
import {watch} from 'node:fs';
import {matchesGlob} from 'node:path';

const GLOBS = Object.freeze([
    //

    '{src,scripts}/**/*.{js,mjs,json}',
    'docs/**/*.md',
    '*.json',
    '.gomit.conf.json',

    //
]);

const CLI = Object.freeze([
    //

    'npx',

    //

    'prettier',
    '--write',

    '--log-level warn',
    //

    ...GLOBS.map($ => `"${$}"`),

    //
]).join(' ');

const format = () => {
    try {
        return execSync(CLI, {stdio: 'inherit'});
    } catch (e) {
        console.warn(e?.message ?? e);
    }
};

const isWatched = f => Boolean(f) && GLOBS.some(g => matchesGlob(f.replaceAll('\\', '/'), g));

const TIMEOUT = 250;

const main = () => {
    format();

    let timer = null;
    const listener = (ev, file) => {
        if (!isWatched(file)) return;
        clearTimeout(timer);
        timer = setTimeout(format, TIMEOUT);
    };

    const watcher = watch('.', {recursive: true}, listener);

    const quit = () => {
        clearTimeout(timer);
        watcher.close();
        process.exit(0);
    };

    process.once('SIGINT', quit);
    process.once('SIGTERM', quit);
};

main();
