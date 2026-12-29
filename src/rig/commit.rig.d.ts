export const ontoPreview: ($?: { subject?: unknown; body?: unknown } | null) => string;

export namespace rigInterpolate {
    export type $ = {
        template: string;
        syntax?: RegExp | null;
        slots: gomit.Dict;
    };
}

export const rigInterpolate: gomit.Rig<rigInterpolate.$, string, string>;

export namespace rigPickOption {
    export type $ = {
        ask: typeof import('./io.rig.js').rigAsk;
        write: typeof import('./io.rig.js').rigWrite;
        items: gomit.Dict;
        optional?: boolean;
        prefill?: string;
    };
}

export const rigPickOption: gomit.AsyncRig<rigPickOption.$, gomit.Dict<string> | symbol>;

export namespace rigResolveSlot {
    export type $ = {
        ask: typeof import('./io.rig.js').rigAsk;
        force?: boolean;
        given?: string | null;
        interpolate: typeof rigInterpolate;
        interactive?: boolean;
        name: string;
        pickOption: typeof rigPickOption;
        prefill?: string;
        props?: Record<string, string>;
        slot: gomit.Slot;
        write: typeof import('./io.rig.js').rigWrite;
    };

    export type Pass = {
        rendered: string;
        answer: string;
    };
}

export const rigResolveSlot: gomit.AsyncRig<rigResolveSlot.$, rigResolveSlot.Pass | symbol>;

export namespace rigResolveAllSlots {
    export type $ = {
        ask: typeof import('./io.rig.js').rigAsk;
        defaults?: Record<string, string>;
        force?: boolean;
        given?: Record<string, string>;
        interactive?: boolean;
        resolveSlot: typeof rigResolveSlot;
        slots: gomit.Dict<gomit.Slot>;
        write: typeof import('./io.rig.js').rigWrite;
    };

    export type Pass = {
        slots: Record<string, string>;
        answers: Record<string, string>;
    };
}

export const rigResolveAllSlots: gomit.AsyncRig<rigResolveAllSlots.$, rigResolveAllSlots.Pass | symbol>;

export namespace rigBuildMessage {
    export type $ = {
        config: gomit.Config;
        defaults?: Record<string, string>;
        force?: boolean;
        given?: Record<string, string>;
        interactive?: boolean;
        interpolate: typeof rigInterpolate;
        resolveAllSlots: typeof rigResolveAllSlots;
    };

    export type Pass = {
        subject: string;
        body: string;
        answers: Record<string, string>;
    };
}

export const rigBuildMessage: gomit.AsyncRig<rigBuildMessage.$, rigBuildMessage.Pass | symbol>;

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
        interpolate: typeof rigInterpolate;
        syntax?: RegExp | null;
    };

    export type Pass = {
        head: string;
        body: string;
        slots: Record<string, string>;
    };
}

export const rigReadLastCommit: gomit.Rig<rigReadLastCommit.$, rigReadLastCommit.Pass>;

export namespace rigConfirmCommit {
    export type $ = {
        ask: typeof import('./io.rig.js').rigAsk;
        write: typeof import('./io.rig.js').rigWrite;
        subject: string;
        body?: string;
    };

    export type Pass = 'yes' | 'redo' | symbol;
}

export const rigConfirmCommit: gomit.AsyncRig<rigConfirmCommit.$, rigConfirmCommit.Pass>;

export namespace rigDraftMessage {
    export type $ = {
        buildMessage: typeof rigBuildMessage;
        confirmCommit: typeof rigConfirmCommit;
        config: gomit.Config;
        defaults?: Record<string, string>;
        force?: boolean;
        given?: Record<string, string>;
        interactive?: boolean;
        needConfirm?: boolean;
    };

    export type Pass = rigBuildMessage.Pass;
}

export const rigDraftMessage: gomit.AsyncRig<rigDraftMessage.$, rigDraftMessage.Pass | symbol>;
