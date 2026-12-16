### Changelog

All notable changes to this project will be documented in this file. Dates are displayed in UTC.

#### [13.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v12.1.0...13.0.0)

- feat(ipa): CLOUDP-493084 Skip IPA-106, IPA-107 and IPA-108 status checks for long-running operations [`#1652`](https://github.com/mongodb/openapi/pull/1652)

#### [ipa-validation-ruleset-v12.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v12.0.1...ipa-validation-ruleset-v12.1.0)

> 11 December 2026

- docs(ipa): add AGENTS.md and split the IPA contributing guide [`#1636`](https://github.com/mongodb/openapi/pull/1636)
- feat(ipa): CLOUDP-485344 support top-level singleton resources [`#1634`](https://github.com/mongodb/openapi/pull/1634)
- chore(ipa): temporarily exempt MongosTopology effectiveAutoScaling from IPA-111 [`#1617`](https://github.com/mongodb/openapi/pull/1617)
- chore(ipa): temporarily exempt MongosTopology effectiveAutoScaling from IPA-111 [`#1615`](https://github.com/mongodb/openapi/pull/1615)

### [ipa-validation-ruleset-v12.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v11.4.0...ipa-validation-ruleset-v12.0.0)

> 12 November 2026

- fix(ipa): Refine IPA-106/IPA-107 body matching rules [`#1578`](https://github.com/mongodb/openapi/pull/1578)
- chore(ipa): bump the npm-minor-and-patch group in /tools/spectral/ipa with 3 updates [`#1597`](https://github.com/mongodb/openapi/pull/1597)

#### [ipa-validation-ruleset-v11.4.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v11.3.0...ipa-validation-ruleset-v11.4.0)

> 5 November 2026

- fix(ipa): remove IPA-123 rule limiting enums to 20 values [`#1588`](https://github.com/mongodb/openapi/pull/1588)
- refactor(ipa): CLOUDP-453872 migrate IPA-104 and IPA-113 to defineRule [`#1565`](https://github.com/mongodb/openapi/pull/1565)
- fix(ipa): IPA 108/106 read only check bug [`#1574`](https://github.com/mongodb/openapi/pull/1574)
- refactor(ipa): CLOUDP-453872 defineRule collects results, generated Applies to docs [`#1564`](https://github.com/mongodb/openapi/pull/1564)
- refactor(ipa): CLOUDP-453872 named rule conditions, RuleContext and defineRule [`#1529`](https://github.com/mongodb/openapi/pull/1529)
- chore(ipa): bump fast-uri from 3.0.6 to 3.1.9 in /tools/spectral/ipa [`#1560`](https://github.com/mongodb/openapi/pull/1560)
- chore(ipa): bump handlebars from 4.7.9 to 4.7.10 in /tools/spectral/ipa [`#1559`](https://github.com/mongodb/openapi/pull/1559)
- chore(ipa): CLOUDP-453871 add snapshot and compare scripts for behavior-neutral refactors [`#1528`](https://github.com/mongodb/openapi/pull/1528)

#### [ipa-validation-ruleset-v11.3.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v11.2.0...ipa-validation-ruleset-v11.3.0)

> 13 October 2026

- feat(ipa): allow schema-level IPA-112 is-prefix exceptions [`#1548`](https://github.com/mongodb/openapi/pull/1548)
- refactor(ipa): simplyfy bool expression using DeMorgan's law [`#1547`](https://github.com/mongodb/openapi/pull/1547)
- chore(ipa): bump @stoplight/spectral-core from 1.23.1 to 1.24.0 in /tools/spectral/ipa [`#1533`](https://github.com/mongodb/openapi/pull/1533)
- chore(ipa): bump @stoplight/spectral-functions from 1.10.5 to 1.11.0 in /tools/spectral/ipa [`#1532`](https://github.com/mongodb/openapi/pull/1532)
- chore(ipa): bump @stoplight/spectral-cli from 6.16.3 to 6.17.0 in /tools/spectral/ipa [`#1531`](https://github.com/mongodb/openapi/pull/1531)
- chore(ipa): bump auto-changelog from 2.6.1 to 2.7.0 in /tools/spectral/ipa [`#1518`](https://github.com/mongodb/openapi/pull/1518)
- feat(ipa): CLOUDP-397829: Disallow nullable booleans [`#1517`](https://github.com/mongodb/openapi/pull/1517)

#### [ipa-validation-ruleset-v11.2.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v11.1.0...ipa-validation-ruleset-v11.2.0)

> 22 September 2026

- feat(ipa): Add IPA-111 validation rules [`#1460`](https://github.com/mongodb/openapi/pull/1460)
- chore(ipa): bump auto-changelog from 2.6.0 to 2.6.1 in /tools/spectral/ipa [`#1479`](https://github.com/mongodb/openapi/pull/1479)
- chore(ipa): CLOUDP-442116 - backport from MMS [`#1472`](https://github.com/mongodb/openapi/pull/1472)
- feat(ipa): require long-running operations to expose an Operations endpoint [`#1461`](https://github.com/mongodb/openapi/pull/1461)
- feat(ipa): add IPA-132 long-running operation initiation rules [`#1448`](https://github.com/mongodb/openapi/pull/1448)
- fix(ipa): correct parent-resource check in resourceBelongsToSingleParent [`#1449`](https://github.com/mongodb/openapi/pull/1449)
- refactor(ipa): single-source the legacy long-running operation list [`#1447`](https://github.com/mongodb/openapi/pull/1447)
- feat(ipa): forbid custom methods on Operations endpoints [`#1446`](https://github.com/mongodb/openapi/pull/1446)
- feat(ipa): add IPA-132 LRO classification rules [`#1444`](https://github.com/mongodb/openapi/pull/1444)
- feat(ipa): add IPA-132 OperationResponse schema rules [`#1437`](https://github.com/mongodb/openapi/pull/1437)
- feat(ipa): implement IPA-132 ruleset and base Operations resource rules [`#1435`](https://github.com/mongodb/openapi/pull/1435)
- chore(ipa): bump @stoplight/spectral-cli from 6.16.2 to 6.16.3 in /tools/spectral/ipa [`#1431`](https://github.com/mongodb/openapi/pull/1431)
- fix(ipa): preserve resource scope in Operations resource operation IDs [`#1414`](https://github.com/mongodb/openapi/pull/1414)

#### [ipa-validation-ruleset-v11.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v11.0.0...ipa-validation-ruleset-v11.1.0)

> 29 July 2026

- fix(ipa): allow Operations endpoint paths in IPA-102 alternation check [`#1406`](https://github.com/mongodb/openapi/pull/1406)
- chore(ipa): bump @stoplight/spectral-cli from 6.16.1 to 6.16.2 in /tools/spectral/ipa [`#1391`](https://github.com/mongodb/openapi/pull/1391)
- fix(ipa): clarify endpoint version lifecycle entries [`#1370`](https://github.com/mongodb/openapi/pull/1370)
- chore(ipa): bump @stoplight/spectral-core from 1.23.0 to 1.23.1 in /tools/spectral/ipa [`#1350`](https://github.com/mongodb/openapi/pull/1350)
- chore(ipa): bump @stoplight/spectral-cli from 6.16.0 to 6.16.1 in /tools/spectral/ipa [`#1349`](https://github.com/mongodb/openapi/pull/1349)
- chore(ipa): bump @stoplight/spectral-functions from 1.10.3 to 1.10.5 in /tools/spectral/ipa [`#1352`](https://github.com/mongodb/openapi/pull/1352)

### [ipa-validation-ruleset-v11.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v10.1.1...ipa-validation-ruleset-v11.0.0)

> 24 June 2026

- feat(ipa): Promote warning rules to error [`#1329`](https://github.com/mongodb/openapi/pull/1329)
- fix(ipa): Update ipa-spectral to include mongoDBEmployeeAccessGrant [`#1328`](https://github.com/mongodb/openapi/pull/1328)

#### [ipa-validation-ruleset-v10.1.1](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v10.1.0...ipa-validation-ruleset-v10.1.1)

> 17 June 2026

- chore(ipa): bump version to 10.1.1 [`#1324`](https://github.com/mongodb/openapi/pull/1324)
- feat(ipa): add MCP to acronym ignore lists [`#1322`](https://github.com/mongodb/openapi/pull/1322)
- chore(ipa): bump @stoplight/spectral-functions from 1.10.2 to 1.10.3 in /tools/spectral/ipa [`#1316`](https://github.com/mongodb/openapi/pull/1316)
- chore(ipa): bump auto-changelog from 2.5.1 to 2.6.0 in /tools/spectral/ipa [`#1297`](https://github.com/mongodb/openapi/pull/1297)
- chore(ipa): bump @stoplight/spectral-core from 1.22.0 to 1.23.0 in /tools/spectral/ipa [`#1267`](https://github.com/mongodb/openapi/pull/1267)
- chore(ipa): bump auto-changelog from 2.5.0 to 2.5.1 in /tools/spectral/ipa [`#1265`](https://github.com/mongodb/openapi/pull/1265)
- chore(ipa): bump @stoplight/spectral-cli from 6.15.1 to 6.16.0 in /tools/spectral/ipa [`#1268`](https://github.com/mongodb/openapi/pull/1268)

#### [ipa-validation-ruleset-v10.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v10.0.0...ipa-validation-ruleset-v10.1.0)

> 21 April 2026

- feat(ipa): New rule for IPA 117 - requests/responses must have schema [`#1231`](https://github.com/mongodb/openapi/pull/1231)
- chore(ipa): bump brace-expansion from 1.1.12 to 1.1.14 in /tools/spectral/ipa [`#1227`](https://github.com/mongodb/openapi/pull/1227)
- chore(ipa): bump picomatch from 2.3.1 to 2.3.2 in /tools/spectral/ipa [`#1226`](https://github.com/mongodb/openapi/pull/1226)
- chore(ipa): bump @stoplight/spectral-core from 1.21.0 to 1.22.0 in /tools/spectral/ipa [`#1212`](https://github.com/mongodb/openapi/pull/1212)
- chore(ipa): bump rollup and @stoplight/spectral-ruleset-bundler in /tools/spectral/ipa [`#1222`](https://github.com/mongodb/openapi/pull/1222)
- chore(ipa): bump handlebars from 4.7.8 to 4.7.9 in /tools/spectral/ipa [`#1220`](https://github.com/mongodb/openapi/pull/1220)
- chore(ipa): bump @stoplight/spectral-cli from 6.15.0 to 6.15.1 in /tools/spectral/ipa [`#1214`](https://github.com/mongodb/openapi/pull/1214)
- chore(ipa): bump @stoplight/spectral-functions from 1.10.1 to 1.10.2 in /tools/spectral/ipa [`#1216`](https://github.com/mongodb/openapi/pull/1216)
- chore(ipa): bump lodash from 4.17.23 to 4.18.1 in /tools/spectral/ipa [`#1200`](https://github.com/mongodb/openapi/pull/1200)
- fix(ipa): relax itemsPerPage validation to require default &gt; 1 for IPA-110 [`#1186`](https://github.com/mongodb/openapi/pull/1186)
- chore(ipa): bump ajv from 8.17.1 to 8.18.0 in /tools/spectral/ipa [`#1154`](https://github.com/mongodb/openapi/pull/1154)
- chore(ipa): bump @eslint/js from 9.39.2 to 10.0.1 [`#1140`](https://github.com/mongodb/openapi/pull/1140)

### [ipa-validation-ruleset-v10.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v9.1.1...ipa-validation-ruleset-v10.0.0)

> 5 February 2026

- feat(ipa): Support reset custom method for singletons [`#1122`](https://github.com/mongodb/openapi/pull/1122)
- chore(ipa): bump @stoplight/spectral-core from 1.20.0 to 1.21.0 in /tools/spectral/ipa [`#1121`](https://github.com/mongodb/openapi/pull/1121)
- fix(ipa): Separate the word-count validation for Operation IDs [`#1114`](https://github.com/mongodb/openapi/pull/1114)
- chore(ipa): bump lodash from 4.17.21 to 4.17.23 in /tools/spectral/ipa [`#1111`](https://github.com/mongodb/openapi/pull/1111)

#### [ipa-validation-ruleset-v9.1.1](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v9.1.0...ipa-validation-ruleset-v9.1.1)

> 15 January 2026

- fix(ipa): Add AI to tags ignore list [`#1093`](https://github.com/mongodb/openapi/pull/1093)
- chore(ipa): remove temp overrides [`#1088`](https://github.com/mongodb/openapi/pull/1088)

#### [ipa-validation-ruleset-v9.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v9.0.0...ipa-validation-ruleset-v9.1.0)

> 12 January 2026

- fix(ipa): Add AI to operation summary format ignore list [`#1077`](https://github.com/mongodb/openapi/pull/1077)
- fix(ipa): Support read-only detection for singleton List responses [`#1061`](https://github.com/mongodb/openapi/pull/1061)

### [ipa-validation-ruleset-v9.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v8.0.0...ipa-validation-ruleset-v9.0.0)

> 22 December 2025

- fix(ipa): Skip read-only validation for resources without GET method [`#1059`](https://github.com/mongodb/openapi/pull/1059)

### [ipa-validation-ruleset-v8.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v7.0.0...ipa-validation-ruleset-v8.0.0)

> 22 December 2025

- fix(ipa): Support read-only standard and singleton resources [`#1057`](https://github.com/mongodb/openapi/pull/1057)

### [ipa-validation-ruleset-v7.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v6.0.0...ipa-validation-ruleset-v7.0.0)

> 16 December 2025

- fix(ipa): Update inline tables regex to handle whitespaces [`#1046`](https://github.com/mongodb/openapi/pull/1046)
- chore(ipa): remove temp overrides [`#1047`](https://github.com/mongodb/openapi/pull/1047)
- chore(ipa): Update README.md to mention `ipa-collector-results-combined.log` [`#977`](https://github.com/mongodb/openapi/pull/977)
- fix(ipa): fix import issue with parquet-wasm package [`#976`](https://github.com/mongodb/openapi/pull/976)
- chore(ipa): bump parquet-wasm from 0.6.1 to 0.7.0 [`#969`](https://github.com/mongodb/openapi/pull/969)

### [ipa-validation-ruleset-v6.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v5.0.0...ipa-validation-ruleset-v6.0.0)

> 15 September 2025

- fix(ipa): Remove temporary overrides from Spectral file [`#954`](https://github.com/mongodb/openapi/pull/954)
- feat(ipa): Upgrade warning-level rules to the error level [`#952`](https://github.com/mongodb/openapi/pull/952)

### [ipa-validation-ruleset-v5.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v4.0.0...ipa-validation-ruleset-v5.0.0)

> 5 September 2025

- fix(ipa): Fix IPA005 rule to allow camel case and numbers in rule name [`#940`](https://github.com/mongodb/openapi/pull/940)

### [ipa-validation-ruleset-v4.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v3.3.0...ipa-validation-ruleset-v4.0.0)

> 2 September 2025

- fix(ipa): make operation ID rules error-level [`#932`](https://github.com/mongodb/openapi/pull/932)
- fix(ipa): refactor, rename pluralization ignore list [`#929`](https://github.com/mongodb/openapi/pull/929)

### [ipa-validation-ruleset-v3.3.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v2.3.0...ipa-validation-ruleset-v3.3.0)

> 28 August 2025

- fix(ipa): Handle abbreviations/numbers in op ID rules [`#927`](https://github.com/mongodb/openapi/pull/927)
- fix(ipa): exception reason formatting [`#918`](https://github.com/mongodb/openapi/pull/918)

#### [ipa-validation-ruleset-v2.3.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v2.2.0...ipa-validation-ruleset-v2.3.0)

> 22 August 2025

- fix(ipa): use rule name from function input instead of hard coded name [`#914`](https://github.com/mongodb/openapi/pull/914)
- feat(ipa): new rule xgen-IPA-117-operation-summary-single-item-wording [`#913`](https://github.com/mongodb/openapi/pull/913)
- fix(ipa): return internal errors as Spectral errors [`#912`](https://github.com/mongodb/openapi/pull/912)
- feat(ipa): new rules for operation summaries starting with specific words [`#903`](https://github.com/mongodb/openapi/pull/903)

#### [ipa-validation-ruleset-v2.2.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v2.1.0...ipa-validation-ruleset-v2.2.0)

> 19 August 2025

- fix(ipa): Add ignore list for nouns in OperationID Validation [`#901`](https://github.com/mongodb/openapi/pull/901)
- feat(ipa): new rule xgen-IPA-117-get-operation-summary-starts-with [`#900`](https://github.com/mongodb/openapi/pull/900)

#### [ipa-validation-ruleset-v2.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v2.0.0...ipa-validation-ruleset-v2.1.0)

> 15 August 2025

- feat(ipa): new rule xgen-IPA-117-operation-summary-format [`#897`](https://github.com/mongodb/openapi/pull/897)
- fix(ipa): child path identifiers inherit parent path exceptions [`#896`](https://github.com/mongodb/openapi/pull/896)

### [ipa-validation-ruleset-v2.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v1.1.0...ipa-validation-ruleset-v2.0.0)

> 15 August 2025

- feat(ipa): new IPA rule xgen-IPA-125-discriminator-must-accompany-oneOf-anyOf-allOf [`#893`](https://github.com/mongodb/openapi/pull/893)
- fix(ipa): include schema descriptions in IPA117 rules [`#895`](https://github.com/mongodb/openapi/pull/895)

#### [ipa-validation-ruleset-v1.1.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v1.0.0...ipa-validation-ruleset-v1.1.0)

> 14 August 2025

- feat(ipa): New rule xgen-IPA-125-oneOf-schema-property-same-type [`#873`](https://github.com/mongodb/openapi/pull/873)

### [ipa-validation-ruleset-v1.0.0](https://github.com/mongodb/openapi/compare/ipa-validation-ruleset-v0.0.1...ipa-validation-ruleset-v1.0.0)

> 13 August 2025

- fix(ipa): Validate both inline and reusable enums [`#890`](https://github.com/mongodb/openapi/pull/890)
- feat(ipa): error on unneeded exceptions IPA 117-126 [`#881`](https://github.com/mongodb/openapi/pull/881)
- feat(ipa): error on unneeded exceptions IPA 108-114 [`#880`](https://github.com/mongodb/openapi/pull/880)
- feat(ipa): error on unneeded exceptions IPA 105-107 [`#878`](https://github.com/mongodb/openapi/pull/878)
- feat(ipa): error on unneeded exceptions IPA 005-104 [`#877`](https://github.com/mongodb/openapi/pull/877)
- docs(ipa): update ipa readme [`#876`](https://github.com/mongodb/openapi/pull/876)

<!-- auto-changelog-above -->

#### ipa-validation-ruleset-v0.0.1

> 8 August 2025

First release of IPA Validation Ruleset package.
