export namespace rigWireUp {
    export type $ = {
        L: gomit.Logger;
        createInterface: typeof import('node:readline/promises').createInterface;
        cwd: string;
        execFileSync: typeof import('node:child_process').execFileSync;
        existsSync: typeof import('node:fs').existsSync;
        homedir: string;
        join: typeof import('node:path').join;
        readFileSync: typeof import('node:fs').readFileSync;
        stdin: NodeJS.ReadableStream;
        stdout: NodeJS.WritableStream;
        verbose?: boolean;
    };

    export type Pass = {
        write: ($: unknown) => boolean;
        buildMessage: gomit.AsyncRig<gomit.Dict, { subject: string; body: string; answers: Record<string, string> }>;
        commitMessage: gomit.Rig<gomit.Dict, boolean>;
        confirmCommit: gomit.AsyncRig<gomit.Dict, 'yes' | 'redo' | symbol>;
        draftMessage: gomit.AsyncRig<gomit.Dict, { subject: string; body: string; answers: Record<string, string> }>;
        loadConfig: gomit.Rig<gomit.Dict, gomit.Config>;
        readLastCommit: gomit.Rig<gomit.Dict, { head: string; body: string; slots: Record<string, string> }>;
    };
}

export const rigWireUp: gomit.Rig<rigWireUp.$, rigWireUp.Pass>;

export namespace rigBoot {
    export type $ = Omit<rigWireUp.$, 'verbose'> & {
        abort: gomit.Rig<gomit.Dict>;
        argv?: unknown[];
        parseArgs: typeof import('node:util').parseArgs;
    };

    export type Pass =
        | { help: true }
        | {
        help: false;
        config: gomit.Config;
        overrides: import('./cli.rig.js').rigCli.Pass;
        prev: { head: string; body: string; slots: Record<string, string> } | null;
        wired: rigWireUp.Pass;
    };
}

export const rigBoot: gomit.Rig<rigBoot.$, rigBoot.Pass>;
