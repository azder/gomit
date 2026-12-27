export const S_HELP: string;

export namespace abort {
    export type $ = {
        L: gomit.Logger;
        exit: (code: number) => void;
        outcome: gomit.Outcome;
        verbose?: boolean;
    };
}

export const abort: gomit.Rig<abort.$>;

export namespace cli {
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
        slots: Record<string, string>;
        verbose: gomit.Trit;
    };
}

export const cli: gomit.Rig<cli.$, cli.Pass, string>;
