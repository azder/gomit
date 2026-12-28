declare namespace gomit {

    export type Trit = true | false | undefined;
    export type Kwit = true | false | undefined | null;
    export type Dict<T = unknown> = Record<PropertyKey, T>;

    export type Coercer<Out, In = unknown> = ($: In) => Out;
    export type Transformer<In, Out> = ($: In) => Out;

    export type Logger = {
        debug: (...args: unknown[]) => unknown;
        warn: (...args: unknown[]) => unknown;
        error: (...args: unknown[]) => unknown;
    };

    export type Outcome<P = unknown, F = unknown> =
        | { pass: P | null; fail?: F | null; stack?: unknown[] }
        | { pass?: P | null; fail: F | null; stack?: unknown[] };

    export type Rig<In, P = unknown, F = unknown> = Transformer<In, Outcome<P, F>>;
    export type AsyncRig<In, P = unknown, F = unknown> = Transformer<In, Promise<Outcome<P, F>>>;

    export type Slot = {
        enum: Dict | null;
        pattern: RegExp | null;
        optional: boolean;
        render: string;
        fallback: string;
    };

    export type Config = {
        dryRun: boolean;
        verbose: boolean;
        format: string;
        slots: Dict<Slot>;
    };


    export namespace ConfFile {
        export type Commented<T> = T & { [key: `#${string}`]: unknown };
        export type Map<T> = Commented<Record<string, T>>;

        export type Value = string | number | boolean | null;
        export type Pattern = string | [source: string, flags?: string | null];
        export type Choice = Value | Map<Value>;
        export type Enum = Value[] | Map<Choice>;

        export type Slot =
            | Pattern
            | Commented<{
            enum: Enum;
            optional?: boolean;
            render?: string;
            fallback?: Value;
        }>
            | Commented<{
            pattern: Pattern;
            optional?: boolean;
            render?: string;
            fallback?: Value;
        }>;
    }

    export type ConfFile = ConfFile.Commented<{
        dryRun?: boolean;
        verbose?: boolean;
        format?: string;
        slots?: ConfFile.Map<ConfFile.Slot>;
    }>;


}
