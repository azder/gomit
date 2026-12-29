export const coerce: <F extends (...$$: any[]) => any>(
    $: F,
) => (...$$: Parameters<F>) => gomit.Outcome<Awaited<ReturnType<F>>, unknown>;


export const schema: <S extends gomit.Dict>(spec: S) => ($?: unknown) => gomit.Outcome<gomit.Dict, string>;


export namespace define {
    export type Injected = {
        E: { [key: PropertyKey]: string };
        FTAG: string;
        logD: (...$$: unknown[]) => void;
        logW: (...$$: unknown[]) => void;
        logE: (...$$: unknown[]) => void;
        $$: unknown[];
    };

    export type Meta<S extends gomit.Dict = gomit.Dict> = {
        name?: string;
        url?: string;
        schema: S;
    };

    export type Fn<S extends gomit.Dict = gomit.Dict, R = unknown> = (
        $: { [K in keyof S]: any } & Injected & { [key: PropertyKey]: any },
    ) => R;
}

export const define: <S extends gomit.Dict, R>(
    meta: define.Meta<S>,
    fn: define.Fn<S, R>,
) => (($?: gomit.Dict) => R | gomit.Outcome<null, string>) & {
    readonly name: string;
    readonly meta: define.Meta<S>;
    readonly impl: define.Fn<S, R>;
};
