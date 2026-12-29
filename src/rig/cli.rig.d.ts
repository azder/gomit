export const S_HELP: string;

export namespace rigAbort {
    export type $ = {
        exit: (code: number) => void;
        logE: (...args: unknown[]) => unknown;
        outcome: gomit.Outcome;
        verbose?: boolean;
    };
}

export const rigAbort: gomit.Rig<rigAbort.$>;

export namespace rigCli {
    export type $ = {
        parseArgs: typeof import('node:util').parseArgs;
        argv?: unknown[];
    };

    export type Pass = {
        amend: boolean;
        build: boolean;
        cliArgs: string[];
        config: string | null;
        dryRun: gomit.Trit;
        force: boolean;
        help: boolean;
        interactive: boolean;
        slots: Record<string, string>;
        verbose: gomit.Trit;
        yes: boolean;
    };
}

export const rigCli: gomit.Rig<rigCli.$, rigCli.Pass, string>;
