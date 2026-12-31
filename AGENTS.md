# AGENTS.md

This repository holds the Atlas OpenAPI specs, the Go tooling around them, and the IPA validation ruleset (Spectral).

Working in `tools/spectral/ipa/` (IPA rules, tests, rule docs)? Read [`tools/spectral/ipa/AGENTS.md`](tools/spectral/ipa/AGENTS.md) first. It has the commands, the hard rules and links to the guides.

Working in the Go tooling? Read that module's guide first. It has the setup and the development loop:

- [`tools/cli/AGENTS.md`](tools/cli/AGENTS.md): `foascli`, the CLI that generates the Federated OpenAPI spec and the API changelog.
- [`tools/foas/AGENTS.md`](tools/foas/AGENTS.md): `foas`, the library `foascli` consumes. A change here can break `foascli`.

Changing a file in `.github/workflows/`? CI lints workflow files with actionlint. Pin every action to a commit SHA and keep the tag as a comment, for example `actions/setup-node@<sha> # v7`.

For anything else, start from [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Public repository

This repository is public. Anyone can read everything in it: code, comments, commit messages, branch names, issues and pull requests with all their comments and reviews, and workflow run logs and summaries. Do not reference internal-only material in any of them:

- Slack channels, threads or messages.
- Private repositories, their file paths, pull requests or commits.
- Internal hostnames or full internal URLs, such as wiki, Confluence, Google Docs or internal docs site addresses.
- Internal configuration names or customer data.

Jira ticket keys and links, for example `CLOUDP-123` or `https://jira.mongodb.org/browse/CLOUDP-123`, are allowed: `jira.mongodb.org` is a public host, though not every project is public. Still describe the context in plain words, so readers do not need the ticket.

When MongoDB engineers need a pointer to an internal page, use a go link (`http://go/<name>`) instead of the page's URL. It reveals no internal host and keeps working when the page moves. Choose a name that reveals nothing the repository does not already show. Outside readers cannot open go links, so in docs put them in a note for MongoDB engineers, not in place of an explanation. Do not hide a link in a repository variable instead: only secrets are masked in run logs.

## Setup

Node comes from the root `.tool-versions`. Before any `npm` or `node` command, use whichever of `asdf` or `mise` is installed (`asdf install` or `mise install`) and check `node -v`. If neither is installed, ask the user how to install one; do not install a Node version manually. If a command fails with "No version is set for nodejs", install the pinned version. Do not work around it with `ASDF_NODEJS_VERSION` or another Node. See [CONTRIBUTING.md](CONTRIBUTING.md#prerequisites).

CI uses the same Node major in every `actions/setup-node` step. A change to `.tool-versions` also changes `node-version` in `.github/workflows/` (`grep -rn node-version .github/workflows`), and the other way round.

## Commits

Commits made with an AI agent end with an `Assisted-by` trailer naming the agent, the model and its version, taken from what is actually running, not guessed:

```text
Assisted-by: <Agent> <Model> <Version>
```

Example:

```text
Assisted-by: Claude Opus 4.5
```

Add the trailer as the last line of the commit message, after a blank line. Do not add it to commits you wrote without an agent.

A pre-commit hook (husky) formats and lints staged files and runs their tests. Let it run, fix what it reports and do not bypass it with `--no-verify`. See [CONTRIBUTING.md](CONTRIBUTING.md#git-hooks).

## Pull request titles

PR titles use the [conventional commits](https://www.conventionalcommits.org/en/v1.0.0/) format, `<type>(<scope>): <description>`, and two CI checks enforce them: `Check Semantic PRs titles` (type and scope allowlists, below) and the `IPA Commit Check` workflow. A PR that changes `tools/spectral/ipa/**` must use the scope `ipa`, matching `^[a-z]+\(ipa\): .+$`. Put a Jira key, when there is one, in the description, not in the scope:

```text
feat(ipa): CLOUDP-123 Skip IPA-106 for long-running operations
```

Other PRs use the scope of the area they change, for example `fix(foascli): ...`. The valid types and scopes are the `types` and `scopes` lists in [`.github/workflows/semantic-commit.yml`](.github/workflows/semantic-commit.yml) (the `Check Semantic PRs titles` check), so read them there instead of guessing. A new area needs its scope added to that list in the same PR. The title is the squash commit message, so write it for the changelog.
