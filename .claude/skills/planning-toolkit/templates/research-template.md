# Research Document Template

Use this template when creating research documents.

---

```markdown
---
date: [Current date and time with timezone in ISO format]
git_commit: [Current commit hash]
branch: [Current branch name]
repository: [Repository name]
topic: "[User's Question/Topic]"
tags: [research, codebase, relevant-component-names]
status: complete
last_updated: [Current date in YYYY-MM-DD format]
last_updated_by: [Researcher name]
---

# Research: [User's Question/Topic]

**Date**: [Current date and time with timezone]
**Git Commit**: [Current commit hash]
**Branch**: [Current branch name]
**Repository**: [Repository name]

## Research Question

[Original user query]

## Summary

[High-level findings answering the user's question - 2-3 paragraphs max]

## Detailed Findings

### [Component/Area 1]
- Finding with reference (`file.ext:line`)
- Connection to other components
- Implementation details

### [Component/Area 2]
- Finding with reference (`file.ext:line`)
- How it relates to other findings
- Notable patterns

### [Component/Area 3]
...

## Code References

Key files and locations discovered:

| File | Lines | Description |
|------|-------|-------------|
| `path/to/file.py` | 123-145 | Description of what's there |
| `another/file.ts` | 45-67 | Description of the code block |

## Architecture Insights

[Patterns, conventions, and design decisions discovered]

- **Pattern 1**: [Description of pattern with example]
- **Pattern 2**: [Description of pattern with example]
- **Convention**: [Naming or structural convention observed]

## Historical Context (from thoughts/)

[Relevant insights from thoughts/ directory with references]

- `thoughts/shared/something.md` - Historical decision about X
- `thoughts/local/notes.md` - Past exploration of Y

Note: Paths exclude "searchable/" even if found there

## Related Research

[Links to other research documents in thoughts/shared/research/]

- `thoughts/shared/research/YYYY-MM-DD-related-topic.md` - Related finding

## Open Questions

[Any areas that need further investigation]

- [ ] Question 1 - why it matters
- [ ] Question 2 - potential impact
```

---

## Frontmatter Field Reference

| Field | Required | Description |
|-------|----------|-------------|
| `date` | Yes | ISO format datetime with timezone |
| `git_commit` | Yes | Full commit hash for reproducibility |
| `branch` | Yes | Branch name for context |
| `repository` | Yes | Repository name |
| `topic` | Yes | Main research topic (quoted string) |
| `tags` | Yes | Array of relevant tags |
| `status` | Yes | `complete`, `in-progress`, or `draft` |
| `last_updated` | Yes | YYYY-MM-DD format |
| `last_updated_by` | Yes | Who last updated |
| `last_updated_note` | No | Brief note on what changed (for follow-ups) |

## Follow-up Research Format

When adding follow-up research to an existing document:

1. Update `last_updated` and `last_updated_by` in frontmatter
2. Add `last_updated_note: "Added follow-up research for [brief description]"`
3. Add new section at end:

```markdown
## Follow-up Research [YYYY-MM-DD HH:MM]

### Question
[Follow-up question from user]

### Findings
[New research findings]

### Updated Understanding
[How this changes or adds to original research]
```
