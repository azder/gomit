export namespace readFile {
    export type $ = {
        L: gomit.Logger;
        readFileSync: typeof import('node:fs').readFileSync;
        filePath: string;
    };
}

export const readFile: gomit.Rig<readFile.$, string>;

export namespace rigAttempt {
    export type $ = {
        L: gomit.Logger;
        execFileSync: typeof import('node:child_process').execFileSync;
        cmd: string;
        args?: string[];
        encoding?: BufferEncoding;
        stdio?: import('node:child_process').StdioOptions;
    };
}

export const rigAttempt: gomit.Rig<rigAttempt.$, string | Buffer>;

export namespace rigCreateAsk {
    export type $ = {
        createInterface: typeof import('node:readline/promises').createInterface;
        stdin: NodeJS.ReadableStream;
        stdout: NodeJS.WritableStream;
    };

    export type Pass = gomit.AsyncRig<{ prompt?: unknown; prefill?: unknown }, string | symbol>;
}

export const rigCreateAsk: gomit.Rig<rigCreateAsk.$, rigCreateAsk.Pass>;

export namespace rigCreateWrite {
    export type $ = {
        stdout: NodeJS.WritableStream;
    };

    export type Pass = ($: unknown) => boolean;
}

export const rigCreateWrite: gomit.Rig<rigCreateWrite.$, rigCreateWrite.Pass>;
