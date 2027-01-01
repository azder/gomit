export namespace rigBoot {
    export type $ = {
        abort: gomit.Rig<gomit.Dict>;
        argv?: unknown[];
        loadConfig: typeof import('./conf.rig.js').rigLoadConfig;
        parseArgs: typeof import('node:util').parseArgs;
        readLastCommit: typeof import('./git.rig.js').rigReadLastCommit;
        write: typeof import('./io.rig.js').rigWrite;
    };

    export type Pass =
        | { help: true }
        | {
        help: false;
        config: gomit.Config;
        overrides: import('./cli.rig.js').rigCli.Pass;
        prev: {
            head: string;
            body: string;
            slots: Record<string, string>;
        } | null;
    };
}

export const rigBoot: gomit.AsyncRig<rigBoot.$, rigBoot.Pass>;

export namespace main {
    export type $ = {
        L: gomit.Logger;
        argv?: unknown[];
        createInterface: typeof import('node:readline/promises').createInterface;
        cwd: string;
        execFileSync: typeof import('node:child_process').execFileSync;
        existsSync: typeof import('node:fs').existsSync;
        exit: (code: number) => void;
        homedir: string;
        join: typeof import('node:path').join;
        parseArgs: typeof import('node:util').parseArgs;
        readFileSync: typeof import('node:fs').readFileSync;
        stdin: NodeJS.ReadableStream;
        stdout: NodeJS.WritableStream;
    };
}

export const main: gomit.AsyncRig<main.$, boolean | symbol>;
