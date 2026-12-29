#!/usr/bin/env node

import {spawnSync} from 'node:child_process';
import {mkdirSync, watch, writeFileSync} from 'node:fs';
import {matchesGlob} from 'node:path';

const GLOBS = Object.freeze([
    //

    '{src,test}/**/*.{js,mjs}',

    //
]);

const OUT_DIR = 'dist';
const FULL_FILE = `${OUT_DIR}/full.tap.txt`;
const FAIL_FILE = `${OUT_DIR}/fail.tap.txt`;
const INFO_FILE = `${OUT_DIR}/info.tap.txt`;

const ARGS = Object.freeze([
    //

    '--test',
    '--test-reporter=tap',
    'src/**/*.test.js',

    //
]);

const extractFailures = raw => {
    const lines = raw.split(/\r?\n/);
    const chunks = [];
    let current = null;
    let baseIndent = 0;

    const flush = () => {
        if (current && !current.some(l => l.includes("failureType: 'subtestsFailed'"))) {
            chunks.push(current.join('\n'));
        }
        current = null;
    };

    for (const line of lines) {
        const trimmed = line.trimStart();
        const indent = line.length - trimmed.length;

        if (trimmed.startsWith('not ok ')) {
            flush();
            current = [line];
            baseIndent = indent;
            continue;
        }

        if (current) {
            const isBoundary =
                indent <= baseIndent &&
                (trimmed.startsWith('ok ') ||
                    trimmed.startsWith('# Subtest:') ||
                    trimmed.startsWith('TAP version') ||
                    /^1\.\.\d+/.test(trimmed));

            if (isBoundary) {
                flush();
                continue;
            }
            current.push(line);
        }
    }

    flush();
    return chunks.join('\n\n');
};

const runTap = () => {
    const res = spawnSync(process.execPath, ARGS, {encoding: 'utf8'});

    const stdout = res.stdout ?? '';
    const stderr = res.stderr ?? '';
    const full = [stdout, stderr].filter(Boolean).join('\n').trim();
    const fail = [extractFailures(stdout), stderr.trim()].filter(Boolean).join('\n\n').trim();

    const infoLines = full.split(/\r?\n/).filter(l => l.startsWith('# ') && !l.startsWith('# Subtest:'));
    const info = infoLines.join('\n');

    mkdirSync(OUT_DIR, {recursive: true});
    writeFileSync(FULL_FILE, full ? `${full}\n` : '', 'utf8');
    writeFileSync(FAIL_FILE, fail ? `${fail}\n` : '', 'utf8');
    writeFileSync(INFO_FILE, info ? `${info}\n` : '', 'utf8');

    const summary = infoLines.join(' | ');
    const status = 0 === res.status ? 'PASS' : 'FAIL';
    console.log(`[tap.watch] ${status}${summary ? ` — ${summary}` : ''} -> ${OUT_DIR}/`);
};

const isWatched = $ => Boolean($) && GLOBS.some(g => matchesGlob($.replaceAll('\\', '/'), g));

const TIMEOUT = 250;

const main = () => {
    runTap();

    let timer = null;
    const listener = (ev, file) => {
        if (!isWatched(file)) return;
        clearTimeout(timer);
        timer = setTimeout(runTap, TIMEOUT);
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
