#!/usr/bin/env node

import {globSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const execPath = process.execPath;
for (const file of globSync('src/**/*.js')) {
    execFileSync(execPath, ['-c', file]);
}
