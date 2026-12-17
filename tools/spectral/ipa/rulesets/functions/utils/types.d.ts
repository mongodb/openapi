// Shared types for IPA rule functions, used from JSDoc in files with // @ts-check.
// Type-checked with `npm run ipa-typecheck` (tools/spectral/ipa/jsconfig.json).

import type { OpenAPIV3 } from 'openapi-types';

/** A path item as rules see it: may carry x-xgen extensions next to the operations. */
export type PathItem = OpenAPIV3.PathItemObject & { [extension: `x-${string}`]: unknown };

/** The path items of one resource, keyed by path, see getResourcePathItems. */
export type ResourcePathItems = Readonly<Record<string, PathItem>>;

/** An OpenAPI document; `paths` is the only part rules rely on structurally. */
export type Document = { paths: Record<string, PathItem> } & Record<string, unknown>;

/** The third argument Spectral passes to a rule function. */
export interface SpectralContext {
  path: Array<string>;
  documentInventory: { resolved: Document; unresolved: Document };
  rule: { name: string };
}

/** A validation error returned by a rule's check. */
export interface RuleError {
  path?: Array<string>;
  message: string;
}

/** An entry in the collector log: adoptions, violations, exceptions and, with IPA_TRACE=1, trace entries. */
export interface CollectorEntry {
  componentId: string;
  ruleName: string;
  exceptionReason?: string;
  [detail: string]: unknown;
}
