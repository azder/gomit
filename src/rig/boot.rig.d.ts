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
