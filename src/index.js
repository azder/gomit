#!/usr/bin/env node

import {main} from '#src/rig/boot.rig.js';
import CP from 'node:child_process';
import FS from 'node:fs';
import OS from 'node:os';
import PATH from 'node:path';
import PROC from 'node:process';
import RL from 'node:readline/promises';
import UTIL from 'node:util';

// noinspection JSIgnoredPromiseFromCall
main({
    L: console,
    parseArgs: UTIL.parseArgs,
    argv: PROC.argv.slice(2),
    cwd: PROC.cwd(),
    stdin: PROC.stdin,
    stdout: PROC.stdout,
    exit: PROC.exit,
    homedir: OS.homedir(),
    existsSync: FS.existsSync,
    readFileSync: FS.readFileSync,
    join: PATH.join,
    createInterface: RL.createInterface,
    execFileSync: CP.execFileSync,
});
