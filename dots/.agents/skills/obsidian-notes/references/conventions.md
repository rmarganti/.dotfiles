# Note Conventions

## Frontmatter

Every note requires frontmatter. Minimum viable:

```yaml
---
tags: []
---
```

Full example:

```yaml
---
tags: [typescript, api-design]
aliases: [Human Readable Name]
---
```

- `tags` — always present, even if empty; check existing vault tags before inventing new ones
- `aliases` — optional; use when the filename differs meaningfully from how you'd naturally reference the topic

## Filenames

- **kebab-case**: `api-design-patterns.md`, `postgres-cheatsheet.md`
- Lowercase, no spaces, no special characters
- Descriptive but concise — prefer `git-rebase.md` over `notes-about-git-rebase-onto.md`

## Folder Structure

Group notes by domain, not by type:

```
work/
├── index.md
├── projects/
│   ├── index.md
│   └── adapt/
│       ├── index.md
│       └── adapt.md
├── programming-notes/
│   ├── index.md
│   ├── typescript.md
│   └── postgres.md
└── cheatsheets/
    ├── index.md
    └── git.md
```

- New content goes into the most specific matching folder
- Create a new folder when 2+ notes share a topic with no existing home
- Prefer depth over accumulating unrelated content in root or catch-all files

## index.md Files

`index.md` files are recommended for stable topic folders and the vault root. Required format when present:

```markdown
---
tags: [index]
---

# Folder Name

Brief description of what lives in this folder.

## Contents

- [Note Title](note-file.md) — one-line description
- [Another Note](other-file.md) — one-line description

## Subfolders

- [Subfolder](subfolder/index.md) — brief description
```

- Update whenever a note is added to or removed from the folder
- The root `index.md` is the vault's table of contents — keep it current
- Do not force-create folder indexes immediately; add them as folders become important or gain multiple related notes

## Sensitive content

- Avoid duplicating credentials, secrets, tokens, passwords, or private keys into new notes
- Prefer summarizing sensitive material and linking to the canonical note containing it
- If a note already contains sensitive content, minimize further spread during reorganization

## Links

Use standard relative markdown links only:

```markdown
[Postgres Cheatsheet](../cheatsheets/postgres.md)
[Adapt Project](../projects/adapt/adapt.md)
```

- Always relative paths, never absolute
- Link when you mention a concept that has its own dedicated note
- Prefer linking at first mention in a note, not every occurrence

## Tags

- Lowercase, hyphenated: `api-design`, `work-in-progress`
- Created organically based on content — but always check existing tags first
- Prefer reusing an existing tag over creating a near-duplicate
- Remove overly generic tags that add no value (e.g. `stuff`, `misc`)

Common patterns:

- **Topic**: `typescript`, `postgres`, `fastly`, `terraform`
- **Domain**: `work`, `personal`, `infrastructure`, `frontend`
- **Type**: `cheatsheet`, `reference`, `wip`, `index`

## Diary Notes

Daily diary notes live under `<vault>/diary/` and follow their own conventions, separate from regular topic notes.

- **Filename**: `YYYY-MM-DD.md` (exempt from the kebab-case rule)
- **Template** (use these exact frontmatter keys — `id`, `aliases`, `tags` — not `date`):

```markdown
---
id: "YYYY-MM-DD"
aliases:
  - Month DD, YYYY
tags:
  - daily-notes
---

# Month DD, YYYY

## Project Name

- Plain, human-readable one-liner about what was worked on ([#123](https://github.com/...))
```

- Use zero-padded day numbers in `aliases` and the `#` heading (e.g., `December 01, 2026`).
- Group bullets under `## <Project Name>` headings (use human project names like `## Kiwi` or `## Adapt`, not raw `org/repo` slugs or `## GitHub Activity` wrappers; unpack monorepo prefixes like `[kiwi]` into `## Kiwi`; use `## Various` for cross-cutting or miscellaneous items).
- Write **human-readable one-liners** about what was worked on, combining related PRs/commits into a single concise sentence where natural, with simple inline PR links (`[#123](url)`).
- **Never** include commit SHAs, branch names, `Commits (...)` sub-lists, raw Jira-key commit dumps, or copy-pasted script output.
- **Atomic**: diary notes are standalone. Do **not** link into vault project notes, do **not** add diary files to `index.md`, and do **not** add extra tags beyond `daily-notes`.

**Good:**

```markdown
## Kiwi

- Improved article logging (abandoned draft deletes, renames, deletions, indexing typo) and stopped logging raw JWTs ([#1881](https://github.com/org/repo/pull/1881), [#1882](https://github.com/org/repo/pull/1882), [#1883](https://github.com/org/repo/pull/1883), [#1886](https://github.com/org/repo/pull/1886), [#1887](https://github.com/org/repo/pull/1887))
- Preserved `articles.updated_at` when clearing `preNotificationVersionId` ([#1884](https://github.com/org/repo/pull/1884))

## Adapt

- Ensured deleted campaign names remain unique ([#651](https://github.com/org/repo/pull/651))
```

**Avoid:**

```markdown
## GitHub Activity (`org`)

### org/dmp-monorepo
- **PRs opened**: #1881, #1882, #1883
- **Commits (`default`)**:
  - `90cb3e9` [kiwi] PROJ-123: log article metadata (#1881)
```
