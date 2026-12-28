export namespace parseJson {
    export type $ = {
        L: gomit.Logger;
        raw: string;
        source?: string;
    };
}

export const parseJson: gomit.Rig<parseJson.$, unknown>;

export namespace readJsonFile {
    export type $ = {
        L: gomit.Logger;
        readFileSync: typeof import('node:fs').readFileSync;
        filePath: string;
    };
}

export const readJsonFile: gomit.Rig<readJsonFile.$, unknown>;

export namespace normalizePattern {
    export type $ = {
        L: gomit.Logger;
        pattern: gomit.ConfFile.Pattern;
    };
}

export const normalizePattern: gomit.Rig<normalizePattern.$, RegExp>;

export namespace normalizeSlot {
    export type $ = {
        L: gomit.Logger;
        slot: gomit.ConfFile.Slot;
    };
}

export const normalizeSlot: gomit.Rig<normalizeSlot.$, gomit.Slot>;

export namespace rigLoadConfig {
    export type $ = {
        L: gomit.Logger;
        cwd: string;
        homedir: string;
        existsSync: typeof import('node:fs').existsSync;
        readFileSync: typeof import('node:fs').readFileSync;
        join: typeof import('node:path').join;
        configPath?: string | null;
        overrides?: {
            dryRun?: gomit.Trit;
            verbose?: gomit.Trit;
        } | null;
    };
}

export const rigLoadConfig: gomit.Rig<rigLoadConfig.$, gomit.Config>;
