export namespace rigReadFile {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        readFileSync: typeof import('node:fs').readFileSync;
        filePath: string;
    };
}

export const rigReadFile: gomit.Rig<rigReadFile.$, string>;

export namespace rigAttempt {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        execFileSync: typeof import('node:child_process').execFileSync;
        cmd: string;
        args?: string[];
        encoding?: BufferEncoding;
        stdio?: import('node:child_process').StdioOptions;
    };
}

export const rigAttempt: gomit.Rig<rigAttempt.$, string | Buffer>;

export namespace rigAsk {
    export type $ = {
        createInterface: typeof import('node:readline/promises').createInterface;
        stdin: NodeJS.ReadableStream;
        stdout: NodeJS.WritableStream;
        prompt?: unknown;
        prefill?: unknown;
    };
}

export const rigAsk: gomit.AsyncRig<rigAsk.$, string | symbol>;

export namespace rigWrite {
    export type $ = {
        stdout: NodeJS.WritableStream;
        what?: unknown;
    };
}

export const rigWrite: gomit.Rig<rigWrite.$, boolean>;
