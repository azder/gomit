#!/usr/bin/env node

import {globSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {join} from 'node:path/posix';

const OUT = 'dist/collected.prompt.txt';

const GLOBS = Object.freeze([
    //

    'README.md',
    'docs/**/*',
    'ver.json',
    'package.json',
    '.gomit.conf.json',
    'jsconfig.json',
    'tsconfig.json',
    'src/**/*.d.ts',
    'src/**/*.{js,mjs}',

    //
]);

const collect = () =>
    globSync(GLOBS, {withFileTypes: true})
        .filter($ => $.isFile())
        .map($ => join($.parentPath.replaceAll('\\', '/'), $.name));

const NOW = new Date().toISOString();
const HEADER = ' '.repeat(4) + '// file:';
const NL = '\n';
const FOOTER = ' '.repeat(4) + '// done:';

const formatEntry = $ => {
    console.log($);
    const contents = readFileSync($, 'utf8').trimEnd();
    const name = `${$} @ ${NOW}`;
    return HEADER + name + NL + contents + NL + FOOTER + name + NL;
};

const main = () => {
    const files = collect();
    const output = `${files.map(formatEntry).join('\n\n')}\n`;

    mkdirSync(dirname(OUT), {recursive: true});
    writeFileSync(OUT, output, 'utf8');
};

main();
