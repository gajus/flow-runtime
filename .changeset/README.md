# Changesets

Run `npm run changeset` from the repository root. Choose the affected public packages, select a bump for each and write a short explanation for package users. Commit the generated Markdown file with the change.

Use a patch for a compatible fix, a minor for a compatible feature and a major for a breaking change. Include migration instructions for breaking changes. If new plugin output needs a new runtime helper, include both packages.

Changesets combines pending entries in the [version PR](../README.md#publishing-to-npm). Merging it starts publication after checks pass. Documentation, tooling and private workspace changes can go in without a changeset.
