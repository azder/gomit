# `gomit` — User & Configuration Guide

`gomit` is a lightweight, interactive CLI helper for crafting
structured `git commit` messages driven by a declarative
`.gomit.conf.json` configuration file.

---

## 1. Quick Start

1. **Stage your changes** as usual:
    ```sh
    git add -p
    ```
2. **Run `gomit`** inside your repository:
    ```sh
    gomit
    ```
3. **Follow the interactive prompts** for each configured slot (such
   as choosing a commit tag, optional area, optional ticket ID, commit
   subject, and optional commit body).
4. **Commit or preview:**
    - If `"dryRun": false` (default), `gomit` runs
      `git commit -m "<subject>"` (or `-m "<subject>" -m "<body>"` if
      a body is provided).
    - If `"dryRun": true` (or `--dry-run` is passed), `gomit` prints
      the exact `git commit` command and assembled message preview
      without invoking `git commit`.

---

## 2. CLI Usage, Subcommands & Flags

```sh
gomit [amend|build] [options] [subject]
```

### Subcommands

| Subcommand | Description                                                                                                       |
| :--------- | :---------------------------------------------------------------------------------------------------------------- |
| _(none)_   | Prompt for un-supplied slots and run `git commit` (or preview if `dryRun` is enabled).                            |
| `amend`    | Read `HEAD`, display the previous commit, prefill editable prompt defaults from it, and run `git commit --amend`. |
| `build`    | Assemble and print the commit message to `stdout` without invoking `git commit` (useful for scripts or piping).   |

> **Note on `amend` prefill:** `gomit amend` reconstructs slot defaults
> by matching `HEAD`'s subject line against your active `format` and
> `slots` rules. If `format` has changed since the previous commit,
> unmatched slots safely fall back to empty defaults.


### Options

| Flag                  | Description                                                                                 |
| :-------------------- | :------------------------------------------------------------------------------------------ |
| `-c, --config <path>` | Path to a specific configuration file.                                                      |
| `--dry-run`           | Preview the `git commit` command and message without running Git (supports `--no-dry-run`). |
| `--force`             | Bypass enum choice and regex pattern validation checks.                                     |
| `-h, --help`          | Show the CLI help message.                                                                  |
| `-i, --interactive`  | Prompt interactively (default true, false for build; accepts --no-interactive).|
| `-s, --slot <k>=<v>`  | Prefill a slot value or property (repeatable, any order).                                   |
| `-v, --verbose`       | Enable debug logging and full failure trace output (supports `--no-verbose`).               |
| `-y, --yes`   | Skip the confirmation prompt before committing.   |

### Prefilling Slots on the CLI (`-s` & Positional `[subject]`)

- **Positional subject:** `gomit "add slot validation"` prefills the
  `subject` slot (overridable by `-s subject=...`).
- **Enum slots by key, value, or 1-based number:**
    - Keyed map (`tag`): `-s tag=new` or `-s tag=1`
    - List shorthand (`area`): `-s area=rig` or `-s area=2`
- **Dotted property overrides (`-s <slot>.<prop>=<value>`):**
    - Inject or override any template variable inside `render` (e.g.,
      `-s tag=custom -s tag.emoji=🚀 --force`).
    - Pass `-s area.value=0` (without `-s area=...`) to render a
      verbatim scalar value without triggering 1-based menu lookup.

---

## 3. Configuration Discovery Order

Once `gomit` starts, it resolves configuration from the first matching
source:

1. **Explicit path** (`-c` / `--config <path>`).
2. **Project-local config:** `./.gomit.conf.json` in the current
   working directory.
3. **Global user config:** `~/.gomit.conf.json` in your home
   directory.
4. **Built-in defaults:** If neither file exists, `gomit` prompts for
   a `subject` (`1..72` characters) and an optional `body`, formatting
   the subject as `{{subject}}`.

---

## 4. Top-Level `.gomit.conf.json` Options

| Key       | Type      | Default             | Description                                                                   |
| :-------- | :-------- | :------------------ | :---------------------------------------------------------------------------- |
| `dryRun`  | `boolean` | `false`             | Preview the `git commit` command and formatted message instead of committing. |
| `verbose` | `boolean` | `false`             | Enable debug diagnostics and full stack traces on failure.                    |
| `format`  | `string`  | `"{{subject}}"`     | Subject line template referencing slot names via `{{slotName}}`.              |
| `slots`   | `object`  | `{ subject, body }` | Ordered map of promptable commit fields and their validation/rendering rules. |

### Inline `#` Comments

Standard JSON does not support comments, so `gomit` automatically
strips any object key starting with `#` at any nesting depth:

```json
{
    "#dryRun": "Set to false once your configuration is ready",
    "dryRun": true
}
```

---

## 5. Configuring `slots`

Slots are prompted in the exact order they appear under `"slots"`.
Each slot resolves to a rendered string that is substituted into
`"format"` (and `"body"`, when defined, becomes the multi-line commit
body paragraph).

### A. Enum Slots (`enum`)

Use an `enum` slot when the user should pick from a numbered menu.

#### 1. Keyed Metadata Map

Each key is the choice identifier, and its object fields (`emoji`,
`desc`, or any custom keys) are displayed in the menu and exposed to
`render` alongside `{{key}}`:

```json
"tag": {
  "enum": {
    "new": { "emoji": "✨", "desc": "New functionality" },
    "fix": { "emoji": "🦋", "desc": "Bug fix" },
    "mod": { "emoji": "♻️", "desc": "Modify, refactor or tweak" },
    "ops": { "emoji": "🔧", "desc": "Config, docs, or deps" }
  },
  "render": "{{emoji}} {{key}}"
}
```

#### 2. Simple List Shorthand

If choices do not require extra metadata, provide an array of strings.
Each item is exposed as `{{value}}` in `render`:

```json
"area": {
  "enum": ["util", "rig", "conf", "scripts", "misc"],
  "optional": true,
  "render": "({{value}})",
  "fallback": ""
}
```

### B. Pattern Slots (`pattern`)

Use a `pattern` slot for free-form text validated against a regular
expression. A pattern value can be a regex string (`"^.{1,72}$"`) or a
`[source, flags]` tuple (`["^[a-z]+-[0-9]+$", "i"]`):

- **Full object form** (when adding `optional`, `render`, or `fallback`):
    ```json
    "ticket": {
      "pattern": ["^[a-z]+-[0-9]+$", "i"],
      "optional": true,
      "render": " [{{value}}]"
    }
    ```
- **Slot shorthand** (equivalent to `{ "pattern": ... }` with default modifiers):
    ```json
    "subject": "^.{1,72}$"
    ```
    ```json
    "subject": ["^.{1,72}$", "u"]
    ```


### C. Slot Modifiers (`optional`, `render`, `fallback`)

| Property   | Type      | Default | Behavior                                                                                                                                                                                                          |
| :--------- | :-------- | :------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `optional` | `boolean` | `false` | Allows pressing `Enter` on an empty prompt (or empty selection) to skip the slot.                                                                                                                                 |
| `fallback` | `string`  | `""`    | Value returned when an `optional` slot is skipped (bypasses `render`).                                                                                                                                            |
| `render`   | `string`  | `""`    | Template applied when a value is selected/matched. Preserves intentional leading or trailing whitespace (such as `"({{value}})"` or `" [{{value}}]"`). When omitted, the raw `value` (or `key`) is used directly. |

---

### Example Interactive Session Output

Selecting `1` (`new`), `2` (`rig`), entering `JIRA-42`, and typing
`add slot validation`:

- **Subject:** `✨ new(rig) [JIRA-42]: add slot validation`
- **Body:** _(skipped)_

---

## 6. Architecture & Testing

`gomit` uses zero runtime dependencies (`node >= 22.0.0`) and splits its
implementation into two layers under `src/`:

- **`src/util/`** — Pure, zero-contract leaf helpers (`array`, `boolean`,
  `define`, `function`, `number`, `object`, `predicate`, `string`).
- **`src/rig/`** — Schema-validated capabilities (`boot`, `cli`, `conf`,
  `io`, `slot`, `message`, `git`) wired through granular dependency
  injection in `src/index.js` and returning `{ pass, fail }` envelopes.

Run the built-in test suite and static checks:

```sh
npm test
npm run check:node
npm run check:tsc
```


---

## 7. Basic `.gomit.conf.json` Example

Save this as `.gomit.conf.json` in your repository root (or
`~/.gomit.conf.json` for global defaults):

```json
{
    "#dryRun": "Set to true to preview commands without running git commit",
    "dryRun": false,

    "#verbose": "Set to true to print debug logs and full error traces",
    "verbose": false,

    "#format": "Subject layout assembled from slot names in order",
    "format": "{{type}}{{scope}}{{ticket}}: {{subject}}",

    "slots": {
        "type": {
            "#enum": "Keyed map exposing {{key}}, {{emoji}}, and {{desc}}",
            "enum": {
                "feat": {
                    "emoji": "✨",
                    "desc": "New feature"
                },
                "fix": {
                    "emoji": "🐛",
                    "desc": "Bug fix"
                },
                "refactor": {
                    "emoji": "♻️",
                    "desc": "Code restructuring"
                },
                "docs": {
                    "emoji": "📝",
                    "desc": "Documentation only"
                },
                "chore": {
                    "emoji": "🔧",
                    "desc": "Maintenance, tooling, or deps"
                }
            },
            "render": "{{emoji}} {{key}}"
        },

        "scope": {
            "#enum": "List shorthand exposing {{value}}; optional with fallback",
            "enum": ["ui", "api", "db", "cli", "conf"],
            "optional": true,
            "render": "({{value}})",
            "fallback": ""
        },

        "ticket": {
            "#pattern": "Tuple [source, flags] regex with leading space in render",
            "pattern": ["^[a-z]+-[0-9]+$", "i"],
            "optional": true,
            "render": " [{{value}}]"
        },

        "subject": "^.{1,72}$",

        "body": {
            "#body": "Optional multi-line paragraph passed as second -m argument",
            "pattern": [".*", "su"],
            "optional": true
        }
    }
}
```
