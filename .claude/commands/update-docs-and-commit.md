# Update Docs and Commit

---

argument-hint: [commit message]
description: Update changelog, optionally create feature doc, and commit with branch check
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, AskUserQuestion

---

## BEFORE committing, you MUST:

### 1. Check current branch

```bash
git branch --show-current
```

If on `main`:

- STOP and ask user to create a feature branch first
- Suggest: `git checkout -b feature/[description]`
- DO NOT proceed with commit on main

### 2. Update changelog

Read `docs/changelog.md` and add entry under `## [Unreleased]` section:

Format: `- \`category\`: description (files affected)`

Categories:

- `feat` - New feature
- `fix` - Bug fix
- `refactor` - Code restructure
- `docs` - Documentation
- `test` - Tests
- `chore` - Maintenance

### 3. Update cron settings if applicable

If the changes add, modify, or remove any internal/cron endpoints (`apps/server/src/routes/internal/`), update `docs/cron-settings.md` with the new job's endpoint, schedule, and purpose.

### 4. Assess whether a feature doc is needed

Review the staged diff (`git diff --cached` or the changes you just saw) and determine if this is a **significant** change:

**Significant** (warrants a feature doc):

- New feature or domain/module
- Major refactor of a user journey
- New API endpoints, schema tables, or service layer
- Substantial UI/UX changes

**Not significant** (skip feature doc):

- Bug fixes, typo fixes, small refactors
- Config/env changes, dependency updates
- Test-only or docs-only changes
- Minor styling tweaks

**If significant:**

1. Ask the user: _"This looks like a significant change. Want me to create/update a feature doc in `docs/features/`?"_
2. If user says yes, proceed. If no, skip to step 5.

**Check for existing doc:**

- Search `docs/features/` for a file matching this feature name
- If found → update the existing doc (revise or append a dated section)
- If not found → create a new file

**Filename**: `docs/features/MM-DD-featurename.md` (e.g., `10-02-recommendation-branding.md`)

- Use today's date for new files
- Use kebab-case for the feature name portion

**Content — adapt detail level to scope:**

For **small-to-medium features** (journey tweaks, minor new endpoints):

```markdown
# Feature Name

One-line summary.

## What Changed

- Bullet points of what was added/modified

## Why

Brief rationale

## Key Files

- file paths affected

## Notes

Any gotchas or decisions made
```

For **major new features** (new domains, large systems):

```markdown
# Feature Name

One-line summary.

## Why

Problem/rationale

## Architecture

How it works, data flow

## Schema

Tables, columns (if applicable)

## Services & Repositories

File paths, key methods

## API Endpoints

Routes + example JSON (if applicable)

## Key Files

All files involved

## Notes

Decisions, tradeoffs
```

Use existing docs in `docs/features/` (e.g., `staff-picks.md`, `post-vibes.md`) as style reference.

### 5. Stage and commit

```bash
git add -A
git status
```

Show user what will be committed (including any new feature doc). Then:

```bash
git commit -m "[category]: $ARGUMENTS"
```

### 6. Remind about PR

After commit, remind user:

- Push with: `git push -u origin [branch-name]`
- Create PR to merge into `main`

---

## Instructions

1. User wants to commit: $ARGUMENTS
2. Follow steps 1-6 above IN ORDER
3. If on main branch, STOP immediately and help create feature branch
4. Never skip the changelog update
5. Show git status before committing so user can review
6. For feature docs: auto-assess significance, but always confirm with user before creating
