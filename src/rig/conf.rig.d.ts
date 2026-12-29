export namespace rigParseJson {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        raw: string;
        source?: string;
    };
}

export const rigParseJson: gomit.Rig<rigParseJson.$, unknown>;

export namespace rigReadJsonFile {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        parseJson: typeof rigParseJson;
        readFile: typeof import('./io.rig.js').rigReadFile;
        readFileSync: typeof import('node:fs').readFileSync;
        filePath: string;
    };
}

export const rigReadJsonFile: gomit.Rig<rigReadJsonFile.$, unknown>;

export namespace rigNormalizePattern {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        pattern: gomit.ConfFile.Pattern;
    };
}

export const rigNormalizePattern: gomit.Rig<rigNormalizePattern.$, RegExp>;

export namespace rigNormalizeSlot {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        normalizePattern: typeof rigNormalizePattern;
        slot: gomit.ConfFile.Slot;
    };
}

export const rigNormalizeSlot: gomit.Rig<rigNormalizeSlot.$, gomit.Slot>;

export namespace rigLoadConfig {
    export type $ = {
        logW: (...args: unknown[]) => unknown;
        cwd: string;
        homedir: string;
        existsSync: typeof import('node:fs').existsSync;
        readFileSync: typeof import('node:fs').readFileSync;
        readJsonFile: typeof rigReadJsonFile;
        join: typeof import('node:path').join;
        normalizeSlot: typeof rigNormalizeSlot;
        configPath?: string | null;
        overrides?: {
            dryRun?: gomit.Trit;
            verbose?: gomit.Trit;
        } | null;
    };
}

export const rigLoadConfig: gomit.Rig<rigLoadConfig.$, gomit.Config>;
