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
