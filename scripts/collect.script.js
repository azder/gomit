#!/usr/bin/env node

import {globSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {join} from 'node:path/posix';

const OUT = 'dist/collected.prompt.txt';

// Define priority tiers: earlier groups always appear first in the output.
// Files within each group are sorted alphabetically.
const GLOBS = Object.freeze([
    // 1. Entry points & high-level overview
    ['README.md', 'docs/**/*'],

    // 2. Project metadata & configs
    ['ver.json', 'package.json', '.gomit.conf.json', 'jsconfig.json', 'tsconfig.json'],

    // 3. Type definitions
    ['src/**/*.d.ts'],

    // 4. Core implementation
    ['src/**/*.{js,mjs}'],
]);

const collectFileNames = () => {
    const orderedFiles = new Set();

    for (const group of GLOBS) {
        const groupMatches = group
            .flatMap(pattern =>
                globSync(pattern, {
                    withFileTypes: true,
                    exclude: ['**/node_modules/**', '**/.git/**'],
                }),
            )
            .filter(entry => entry.isFile())
            .map(entry => join(entry.parentPath.replaceAll('\\', '/'), entry.name))
            .sort((a, b) => a.localeCompare(b));

        for (const file of groupMatches) {
            orderedFiles.add(file);
        }
    }

    return [...orderedFiles];
};

const NOW = new Date().toISOString();
const HEADER = '    // file: ';
const FOOTER = '    // done: ';

const formatEntry = filePath => {
    console.log(filePath);
    const contents = readFileSync(filePath, 'utf8').trimEnd();
    const label = `${filePath} @ ${NOW}`;
    return `${HEADER}${label}\n${contents}\n${FOOTER}${label}\n`;
};

const main = () => {
    const files = collectFileNames();
    const output = `${files.map(formatEntry).join('\n\n')}\n`;

    mkdirSync(dirname(OUT), {recursive: true});
    writeFileSync(OUT, output, 'utf8');
    console.log(`\nCollected ${files.length} files -> ${OUT}`);
};

main();
