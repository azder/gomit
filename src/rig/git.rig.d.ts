export namespace rigCommitMessage {
    export type $ = {
        attempt: typeof import('./io.rig.js').rigAttempt;
        write: typeof import('./io.rig.js').rigWrite;
        amend?: boolean;
        build?: boolean;
        dryRun?: boolean;
        subject: string;
        body?: string;
    };
}

export const rigCommitMessage: gomit.Rig<rigCommitMessage.$, boolean>;

export namespace rigReadLastCommit {
    export type $ = {
        attempt: typeof import('./io.rig.js').rigAttempt;
        config: gomit.Config;
        interpolate: typeof import('./slot.rig.js').rigInterpolate;
        syntax?: RegExp | null;
    };

    export type Pass = {
        head: string;
        body: string;
        slots: Record<string, string>;
    };
}

export const rigReadLastCommit: gomit.Rig<rigReadLastCommit.$, rigReadLastCommit.Pass>;
