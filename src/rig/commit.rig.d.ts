export const ontoPreview: ($?: { subject?: unknown; body?: unknown } | null) => string;

export namespace interpolate {
    export type $ = {
        template: string;
        syntax?: RegExp | null;
        slots: gomit.Dict;
    };
}

export const interpolate: gomit.Rig<interpolate.$, string, string>;

export namespace pickOption {
    export type $ = {
        ask: gomit.AsyncRig<{ prompt?: unknown; prefill?: unknown }, string | symbol>;
        write: ($: unknown) => unknown;
        items: gomit.Dict;
        optional?: boolean;
        prefill?: string;
    };
}

export const pickOption: gomit.AsyncRig<pickOption.$, gomit.Dict<string> | symbol>;

export namespace resolveSlot {
    export type $ = {
        ask: gomit.AsyncRig<{ prompt?: unknown; prefill?: unknown }, string | symbol>;
        force?: boolean;
        given?: string | null;
        interactive?: boolean;
        name: string;
        prefill?: string;
        props?: Record<string, string>;
        slot: gomit.Slot;
        write: ($: unknown) => unknown;
    };

    export type Pass = {
        rendered: string;
        answer: string;
    };
}

export const resolveSlot: gomit.AsyncRig<resolveSlot.$, resolveSlot.Pass | symbol>;

export namespace rigResolveAllSlots {
    export type $ = {
        ask: gomit.AsyncRig<{ prompt?: unknown; prefill?: unknown }, string | symbol>;
        defaults?: Record<string, string>;
        force?: boolean;
        given?: Record<string, string>;
        interactive?: boolean;
        slots: gomit.Dict<gomit.Slot>;
        write: ($: unknown) => unknown;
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
        write: ($: unknown) => unknown;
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
        ask: gomit.AsyncRig<{ prompt?: unknown; prefill?: unknown }, string | symbol>;
        write: ($: unknown) => unknown;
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
