# AGENTS.md

This repository holds the Atlas OpenAPI specs, the Go tooling around them, and the IPA validation ruleset (Spectral).

Working in `tools/spectral/ipa/` (IPA rules, tests, rule docs)? Read [`tools/spectral/ipa/AGENTS.md`](tools/spectral/ipa/AGENTS.md) first. It has the commands, the hard rules and links to the guides.

For anything else, start from [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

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
