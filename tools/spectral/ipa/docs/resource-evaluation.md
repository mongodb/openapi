# Resource and singleton evaluation

In IPA validation a **resource** is identified by its *resource collection path*, for example `/resource`, and everything that belongs to it. The helpers are in [`resourceEvaluation.js`](../rulesets/functions/utils/resourceEvaluation.js). Rules built with `defineRule` normally use the conditions that wrap them (`path.isCollection`, `path.isInstance`, `resource.isSingleton`, ...) and read `ctx.resourcePathItems`; see [define-rule-and-conditions.md](define-rule-and-conditions.md).

The `/api/atlas/v2` and `/api/atlas/v2/unauth` prefixes are ignored by these helpers.

## Retrieve the path items of a resource

`getResourcePathItems(resourceCollectionPath, allPathItems)` returns the path objects for:

- the resource collection path: `/resource`
- the single resource path: `/resource/{someId}`
- custom method paths: `/resource/{someId}:customMethod` and `/resource:customMethod`

## Identify paths

- `isResourceCollectionIdentifier(path)`: a resource collection, for example `/resource` or `/resource/{id}/child`
- `isSingleResourceIdentifier(path)`: a single resource, for example `/resource/{someId}`
- `isCustomMethodIdentifier(path)`: the path contains `:`
- `isRootLevelResource(path)`: the resource is mounted directly under the API prefix, with no parent

Paths such as `/resource/resource` or `/resource/{id}/{id}` are not recognized as collection or single resource identifiers.

## Singleton resources

`isSingletonResource(resourcePathItems)` takes the object returned by `getResourcePathItems`. A resource is a singleton only if:

- it has exactly one collection-style path
- that path belongs to a parent (`/parent/{id}/child`)
- the collection path has no POST (Create)
- every other path is a custom method

The condition form is `resource.isSingleton` (`resource.hasSingletonShape` for the shape without checking the current path). Rules that fire for collections, such as IPA-105 and IPA-110, skip singletons through it.

Other helpers: `hasGetMethod`, `hasPostMethod`, `hasPutMethod`, `hasPatchMethod`, `hasDeleteMethod`, `hasStandardCreateMethod`, `isReadOnlyResource`.
