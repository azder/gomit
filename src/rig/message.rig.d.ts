export const ontoPreview: ($?: { subject?: unknown; body?: unknown } | null) => string;

export namespace rigBuildMessage {
    export type $ = {
        config: gomit.Config;
        defaults?: Record<string, string>;
        force?: boolean;
        given?: Record<string, string>;
        interactive?: boolean;
        interpolate: typeof import('./slot.rig.js').rigInterpolate;
        resolveAllSlots: typeof import('./slot.rig.js').rigResolveAllSlots;
    };

    export type Pass = {
        subject: string;
        body: string;
        answers: Record<string, string>;
    };
}

export const rigBuildMessage: gomit.AsyncRig<rigBuildMessage.$, rigBuildMessage.Pass | symbol>;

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
