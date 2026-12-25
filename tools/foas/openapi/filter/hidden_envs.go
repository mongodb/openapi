// Copyright 2024 MongoDB Inc
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

package filter

import (
	"encoding/json"
	"fmt"
	"log"
	"slices"
	"strconv"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/mongodb/openapi/tools/foas/apiversion"
)

const (
	hiddenEnvsExtension = "x-xgen-hidden-env"
	hiddenEnvsExtKey    = "envs"
)

// HiddenEnvsFilter removes paths, operations, parameters, request/response bodies, headers, content types,
// schemas and the fields nested in schemas that are hidden for the target environment, then fails if any
// x-xgen-hidden-env extension for the target environment is left.
type HiddenEnvsFilter struct {
	oas      *openapi3.T
	metadata *Metadata
	// removedRefs holds the $ref of every component removed because it is hidden for the target environment,
	// so the objects that reference it are removed too instead of being left with a dangling $ref.
	removedRefs map[string]bool
}

func (f *HiddenEnvsFilter) ValidateMetadata() error {
	return validateMetadata(f.metadata)
}

func (f *HiddenEnvsFilter) Apply() error {
	// delete hidden paths first before processing
	for pathName, pathItem := range f.oas.Paths.Map() {
		f.removePathIfHiddenForEnv(pathName, pathItem)
	}

	// Components go before paths, so a $ref to a removed component is known when the referencing object is visited.
	f.removeHiddenComponents()
	f.applyOnComponents()

	for path, pathItem := range f.oas.Paths.Map() {
		pathItem.Parameters = f.applyOnParameters(pathItem.Parameters)
		if err := f.applyOnPath(pathItem); err != nil {
			return err
		}
		if len(pathItem.Operations()) == 0 {
			f.oas.Paths.Delete(path)
		}
	}

	return f.checkNoHiddenMarkersLeft()
}

// removeHiddenComponents removes the components marked as hidden for the target environment, and records their
// $ref, before anything else is filtered. Components hidden only because of something nested in them, such as a
// parameter whose schema is hidden, are removed later by applyOnComponents.
func (f *HiddenEnvsFilter) removeHiddenComponents() {
	if f.oas.Components == nil {
		return
	}

	for name, schema := range f.oas.Components.Schemas {
		if schema != nil && (f.isHidden(schema.Extensions) || (schema.Value != nil && f.isHidden(schema.Value.Extensions))) {
			f.removeComponent("schemas", name, func() { delete(f.oas.Components.Schemas, name) })
		}
	}

	for name, parameter := range f.oas.Components.Parameters {
		if parameter != nil && (f.isHidden(parameter.Extensions) || (parameter.Value != nil && f.isHidden(parameter.Value.Extensions))) {
			f.removeComponent("parameters", name, func() { delete(f.oas.Components.Parameters, name) })
		}
	}

	for name, header := range f.oas.Components.Headers {
		if header != nil && (f.isHidden(header.Extensions) || (header.Value != nil && f.isHidden(header.Value.Extensions))) {
			f.removeComponent("headers", name, func() { delete(f.oas.Components.Headers, name) })
		}
	}

	for name, requestBody := range f.oas.Components.RequestBodies {
		if requestBody != nil && f.isRequestBodyHiddenForEnv(requestBody) {
			f.removeComponent("requestBodies", name, func() { delete(f.oas.Components.RequestBodies, name) })
		}
	}

	for name, response := range f.oas.Components.Responses {
		if response != nil && f.isResponseHiddenForEnv(response) {
			f.removeComponent("responses", name, func() { delete(f.oas.Components.Responses, name) })
		}
	}
}

// removeComponent removes a component and records its $ref.
func (f *HiddenEnvsFilter) removeComponent(section, name string, remove func()) {
	log.Printf("Removing component: %q from %q because is hidden for target env: %q", name, section, f.metadata.targetEnv)
	remove()
	if f.removedRefs == nil {
		f.removedRefs = map[string]bool{}
	}
	f.removedRefs["#/components/"+section+"/"+jsonPointerEscaper.Replace(name)] = true
}

// isRemovedRef reports whether ref points to a component removed because it is hidden for the target environment.
func (f *HiddenEnvsFilter) isRemovedRef(ref string) bool {
	return ref != "" && f.removedRefs[ref]
}

// applyOnComponents removes the components, and the fields nested in them, that are hidden for the target environment.
func (f *HiddenEnvsFilter) applyOnComponents() {
	if f.oas.Components == nil {
		return
	}

	for name, schema := range f.oas.Components.Schemas {
		if f.isSchemaHiddenForEnv(schema) {
			f.removeComponent("schemas", name, func() { delete(f.oas.Components.Schemas, name) })
		}
	}

	for name, parameter := range f.oas.Components.Parameters {
		if f.isParameterHiddenForEnv(parameter) {
			f.removeComponent("parameters", name, func() { delete(f.oas.Components.Parameters, name) })
		}
	}

	for name, header := range f.oas.Components.Headers {
		if f.isHeaderHiddenForEnv(header) {
			f.removeComponent("headers", name, func() { delete(f.oas.Components.Headers, name) })
		}
	}

	for name, requestBody := range f.oas.Components.RequestBodies {
		if requestBody == nil {
			continue
		}
		if f.isRequestBodyHiddenForEnv(requestBody) {
			f.removeComponent("requestBodies", name, func() { delete(f.oas.Components.RequestBodies, name) })
			continue
		}
		removeHiddenEnvsExtension(requestBody.Extensions)
		if requestBody.Value != nil {
			removeHiddenEnvsExtension(requestBody.Value.Extensions)
			f.applyOnContent(requestBody.Value.Content)
		}
	}

	for name, response := range f.oas.Components.Responses {
		if response == nil {
			continue
		}
		if f.isResponseHiddenForEnv(response) {
			f.removeComponent("responses", name, func() { delete(f.oas.Components.Responses, name) })
			continue
		}
		f.applyOnResponseValue(response)
	}
}

// isSchemaHiddenForEnv reports whether the schema is hidden for the target environment, in which case the caller
// must remove it. Otherwise, it strips the hidden extension from the schema and filters the schemas nested in it.
func (f *HiddenEnvsFilter) isSchemaHiddenForEnv(schema *openapi3.SchemaRef) bool {
	if schema == nil {
		return false
	}

	// Extensions next to a $ref, for example {"$ref": "...", "x-xgen-hidden-env": {...}}
	if f.isHiddenAndStrip(schema.Extensions) {
		return true
	}

	// A referenced schema is a component and is filtered on its own. The reference goes if the component went.
	if schema.Ref != "" {
		return f.isRemovedRef(schema.Ref)
	}

	if schema.Value == nil {
		return false
	}

	if f.isHiddenAndStrip(schema.Value.Extensions) {
		return true
	}

	f.applyOnSchemaValue(schema.Value)
	return false
}

// applyOnSchemaValue removes the fields hidden for the target environment from every schema nested in the schema:
// properties, items, additionalProperties, not, and the branches of allOf, oneOf and anyOf.
func (f *HiddenEnvsFilter) applyOnSchemaValue(schema *openapi3.Schema) {
	for name, property := range schema.Properties {
		if f.isSchemaHiddenForEnv(property) {
			log.Printf("Removing property: %q because is hidden for target env: %q", name, f.metadata.targetEnv)
			delete(schema.Properties, name)
			schema.Required = slices.DeleteFunc(schema.Required, func(r string) bool { return r == name })
		}
	}
	if len(schema.Required) == 0 {
		schema.Required = nil
	}

	if f.isSchemaHiddenForEnv(schema.Items) {
		log.Printf("Removing items because is hidden for target env: %q", f.metadata.targetEnv)
		schema.Items = nil
	}

	if f.isSchemaHiddenForEnv(schema.AdditionalProperties.Schema) {
		log.Printf("Removing additionalProperties because is hidden for target env: %q", f.metadata.targetEnv)
		schema.AdditionalProperties.Schema = nil
	}

	if f.isSchemaHiddenForEnv(schema.Not) {
		log.Printf("Removing not because is hidden for target env: %q", f.metadata.targetEnv)
		schema.Not = nil
	}

	schema.AllOf = f.applyOnSchemaRefs(schema.AllOf)
	schema.OneOf = f.applyOnSchemaRefs(schema.OneOf)
	schema.AnyOf = f.applyOnSchemaRefs(schema.AnyOf)
}

// applyOnSchemaRefs returns the schemas that are not hidden for the target environment, filtered.
func (f *HiddenEnvsFilter) applyOnSchemaRefs(schemas openapi3.SchemaRefs) openapi3.SchemaRefs {
	if schemas == nil {
		return nil
	}

	filtered := slices.DeleteFunc(schemas, f.isSchemaHiddenForEnv)
	if len(filtered) == 0 {
		return nil
	}

	return filtered
}

// applyOnParameters returns the parameters that are not hidden for the target environment, filtered.
func (f *HiddenEnvsFilter) applyOnParameters(parameters openapi3.Parameters) openapi3.Parameters {
	if parameters == nil {
		return nil
	}

	filtered := slices.DeleteFunc(parameters, f.isParameterHiddenForEnv)
	if len(filtered) == 0 {
		return nil
	}

	return filtered
}

// isParameterHiddenForEnv reports whether the parameter, or its schema, is hidden for the target environment.
// Otherwise, it strips the hidden extension and filters the schemas of the parameter.
func (f *HiddenEnvsFilter) isParameterHiddenForEnv(parameter *openapi3.ParameterRef) bool {
	if parameter == nil {
		return false
	}

	if f.isHiddenAndStrip(parameter.Extensions) {
		log.Printf("Removing parameter: %q because is hidden for target env: %q", parameter.Ref, f.metadata.targetEnv)
		return true
	}

	// A referenced parameter is a component and is filtered on its own. The reference goes if the component went.
	if parameter.Ref != "" {
		if f.isRemovedRef(parameter.Ref) {
			log.Printf("Removing parameter: %q because the component is hidden for target env: %q", parameter.Ref, f.metadata.targetEnv)
			return true
		}
		return false
	}

	if parameter.Value == nil {
		return false
	}

	if f.isHiddenAndStrip(parameter.Value.Extensions) || f.isSchemaHiddenForEnv(parameter.Value.Schema) {
		log.Printf("Removing parameter: %q because is hidden for target env: %q", parameter.Value.Name, f.metadata.targetEnv)
		return true
	}

	f.applyOnContent(parameter.Value.Content)
	return false
}

// applyOnHeaders removes the headers hidden for the target environment and filters the schemas of the others.
func (f *HiddenEnvsFilter) applyOnHeaders(headers openapi3.Headers) {
	for name, header := range headers {
		if f.isHeaderHiddenForEnv(header) {
			log.Printf("Removing header: %q because is hidden for target env: %q", name, f.metadata.targetEnv)
			delete(headers, name)
		}
	}
}

// isHeaderHiddenForEnv reports whether the header, or its schema, is hidden for the target environment.
// Otherwise, it strips the hidden extension and filters the schemas of the header.
func (f *HiddenEnvsFilter) isHeaderHiddenForEnv(header *openapi3.HeaderRef) bool {
	if header == nil {
		return false
	}

	if f.isHiddenAndStrip(header.Extensions) {
		return true
	}

	// A referenced header is a component and is filtered on its own. The reference goes if the component went.
	if header.Ref != "" {
		return f.isRemovedRef(header.Ref)
	}

	if header.Value == nil {
		return false
	}

	if f.isHiddenAndStrip(header.Value.Extensions) || f.isSchemaHiddenForEnv(header.Value.Schema) {
		return true
	}

	f.applyOnContent(header.Value.Content)
	return false
}

// applyOnContent removes the content types that are hidden for the target environment, or whose schema is,
// and filters the schemas of the others.
func (f *HiddenEnvsFilter) applyOnContent(content openapi3.Content) {
	for k, contentType := range content {
		if contentType == nil {
			continue
		}

		if isContentTypeHiddenForEnv(contentType, f.metadata.targetEnv) || f.isSchemaHiddenForEnv(contentType.Schema) {
			log.Printf("Removing contentType: %q because is hidden for target env: %q", k, f.metadata.targetEnv)
			// Remove ContentType if it is hidden for the target environment
			delete(content, k)
			continue
		}

		// Remove the Hidden extension from the final OAS
		removeHiddenEnvsExtension(contentType.Extensions)
	}
}

// applyOnResponseValue strips the hidden extension from the response value and filters its content and headers.
func (f *HiddenEnvsFilter) applyOnResponseValue(response *openapi3.ResponseRef) {
	removeHiddenEnvsExtension(response.Extensions)
	if response.Value == nil {
		return
	}

	removeHiddenEnvsExtension(response.Value.Extensions)
	f.applyOnContent(response.Value.Content)
	f.applyOnHeaders(response.Value.Headers)
}

// isHidden reports whether the extensions hide the object for the target environment, without changing them.
func (f *HiddenEnvsFilter) isHidden(extensions map[string]any) bool {
	extension, ok := extensions[hiddenEnvsExtension]
	return ok && isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
}

// isHiddenAndStrip reports whether the extensions hide the object for the target environment.
// When they do not, it removes the hidden extension so it is not published.
func (f *HiddenEnvsFilter) isHiddenAndStrip(extensions map[string]any) bool {
	extension, ok := extensions[hiddenEnvsExtension]
	if !ok {
		return false
	}

	log.Printf("Found x-hidden-envs: K: %q, V: %q", hiddenEnvsExtension, extension)
	if isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv) {
		return true
	}

	// Remove the Hidden extension from the final OAS
	delete(extensions, hiddenEnvsExtension)
	return false
}

func removeHiddenEnvsExtension(extensions map[string]any) {
	delete(extensions, hiddenEnvsExtension)
}

// checkNoHiddenMarkersLeft returns an error if the filtered OAS still has an x-xgen-hidden-env extension
// for the target environment, so a spec that would publish a hidden object is never released.
func (f *HiddenEnvsFilter) checkNoHiddenMarkersLeft() error {
	data, err := json.Marshal(f.oas)
	if err != nil {
		return fmt.Errorf("failed to marshal the filtered OpenAPI spec: %w", err)
	}

	var doc any
	if err := json.Unmarshal(data, &doc); err != nil {
		return fmt.Errorf("failed to unmarshal the filtered OpenAPI spec: %w", err)
	}

	var leftovers []string
	findHiddenMarkers(doc, "#", f.metadata.targetEnv, &leftovers)
	if len(leftovers) == 0 {
		return nil
	}

	slices.Sort(leftovers)
	return fmt.Errorf("%d %s extensions for target env %q remain after filtering: %s",
		len(leftovers), hiddenEnvsExtension, f.metadata.targetEnv, strings.Join(leftovers, ", "))
}

// findHiddenMarkers appends the JSON pointer of every object under node that is hidden for the target environment.
func findHiddenMarkers(node any, pointer, targetEnv string, leftovers *[]string) {
	switch v := node.(type) {
	case map[string]any:
		if extension, ok := v[hiddenEnvsExtension]; ok && isHiddenExtensionEqualToTargetEnv(extension, targetEnv) {
			*leftovers = append(*leftovers, pointer)
		}
		for key, child := range v {
			findHiddenMarkers(child, pointer+"/"+jsonPointerEscaper.Replace(key), targetEnv, leftovers)
		}
	case []any:
		for i, child := range v {
			findHiddenMarkers(child, pointer+"/"+strconv.Itoa(i), targetEnv, leftovers)
		}
	}
}

var jsonPointerEscaper = strings.NewReplacer("~", "~0", "/", "~1")

// Remove OpenAPI Response, RequestBody and Operation if they are hidden for the specific environment.
// Note: removeOperationIfHiddenForEnv must run after removeResponseIfHiddenForEnv.
func (f *HiddenEnvsFilter) applyOnPath(pathItem *openapi3.PathItem) error {
	for k, operation := range pathItem.Operations() {
		operation.Parameters = f.applyOnParameters(operation.Parameters)
		f.removeResponseIfHiddenForEnv(operation)
		f.removeRequestBodyIfHiddenForEnv(operation)
		f.removeOperationIfHiddenForEnv(k, pathItem, operation)
	}

	return nil
}

func (f *HiddenEnvsFilter) removePathIfHiddenForEnv(pathName string, pathItem *openapi3.PathItem) {
	if isPathHiddenForEnv := f.isPathHiddenForEnv(pathItem); isPathHiddenForEnv {
		log.Printf("Removing path: %q because is hidden for target env: %q", pathItem.Ref, f.metadata.targetEnv)
		f.oas.Paths.Delete(pathName) // Remove Path if it is hidden for the target environment
	} else if pathItem.Extensions != nil {
		// Remove the Hidden extension from the final OAS
		delete(pathItem.Extensions, hiddenEnvsExtension)
	}
}

func (f *HiddenEnvsFilter) removeOperationIfHiddenForEnv(pathName string, pathItem *openapi3.PathItem, operation *openapi3.Operation) {
	if isOperationHiddenForEnv := f.isOperationHiddenForEnv(operation); isOperationHiddenForEnv {
		log.Printf("Removing operation: %q from path: %q because is hidden for target env: %q", pathName, pathItem.Ref, f.metadata.targetEnv)
		pathItem.SetOperation(pathName, nil) // Remove Operation if it is hidden for the target environment
		return
	} else if operation.Extensions != nil {
		// Remove the Hidden extension from the final OAS
		delete(operation.Extensions, hiddenEnvsExtension)
	}
}

func (f *HiddenEnvsFilter) removeRequestBodyIfHiddenForEnv(operation *openapi3.Operation) {
	if operation.RequestBody == nil {
		return
	}

	if f.isRequestBodyHiddenForEnv(operation.RequestBody) {
		log.Printf("Removing requestBody from operationID: %q because is hidden for target env: %q", operation.OperationID, f.metadata.targetEnv)
		operation.RequestBody = nil // Remove RequestBody if it is hidden for the target environment
		return
	}

	// Remove the Hidden extension from the final OAS
	removeHiddenEnvsExtension(operation.RequestBody.Extensions)
	if operation.RequestBody.Value == nil {
		return
	}

	removeHiddenEnvsExtension(operation.RequestBody.Value.Extensions)
	f.applyOnContent(operation.RequestBody.Value.Content)
}

func (f *HiddenEnvsFilter) removeResponseIfHiddenForEnv(operation *openapi3.Operation) {
	for k, response := range operation.Responses.Map() {
		if f.isResponseHiddenForEnv(response) {
			log.Printf("Removing response: %q from operationID: %q because is hidden for target env: %q", k, operation.OperationID, f.metadata.targetEnv)
			operation.Responses.Delete(k) // Remove Response if it is hidden for the target environment
			continue
		}

		f.applyOnResponseValue(response)
	}
}

// isOperationHiddenForEnv determines if an operation should be hidden for the target environment.
// It returns true if the operation is explicitly marked as hidden via the extension, or if
// the target version is non-stable (preview/upcoming) and the operation lacks the corresponding
// content type in its 2xx responses. isOperationHiddenForEnv must be executed after the response was already
// filtered out.
func (f *HiddenEnvsFilter) isOperationHiddenForEnv(operation *openapi3.Operation) bool {
	if operation == nil {
		return false
	}

	if extension, ok := operation.Extensions[hiddenEnvsExtension]; ok {
		log.Printf("Found x-hidden-envs in the operation: K: %q, V: %q", hiddenEnvsExtension, extension)
		return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
	}

	if f.metadata.targetVersion == nil || f.metadata.targetVersion.IsStable() {
		return false
	}

	// When targeting non-stable versions (preview or upcoming), x-hidden-envs is often applied narrowly
	// to specific response content types to preserve the stable version in production.
	//
	// Since removeResponseIfHiddenForEnv has already executed, any hidden content types are gone.
	// We must now ensure the operation still contains content relevant to the target version.
	// If the 2xx responses lack the target-specific content type (e.g. "preview"), the operation
	// is effectively hidden for this environment and should be removed entirely.
	if f.metadata.targetVersion.IsPreview() {
		return !hasContentTypeInTheResponse(operation, apiversion.PreviewStabilityLevel)
	}

	return !hasContentTypeInTheResponse(operation, apiversion.UpcomingStabilityLevel)
}

func hasContentTypeInTheResponse(operation *openapi3.Operation, contentType string) bool {
	for responseCode, response := range operation.Responses.Map() {
		if !strings.HasPrefix(responseCode, "20") {
			continue
		}

		if response.Value == nil || response.Value.Content == nil {
			continue
		}

		for contentKey := range response.Value.Content {
			if strings.Contains(contentKey, contentType) {
				return true
			}
		}
	}

	return false
}

func (f *HiddenEnvsFilter) isResponseHiddenForEnv(response *openapi3.ResponseRef) bool {
	if response == nil {
		return false
	}

	if f.isRemovedRef(response.Ref) {
		return true
	}

	if extension, ok := response.Extensions[hiddenEnvsExtension]; ok {
		log.Printf("Found x-hidden-envs in the response: K: %q, V: %q", hiddenEnvsExtension, extension)
		return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
	}

	if response.Value != nil {
		if extension, ok := response.Value.Extensions[hiddenEnvsExtension]; ok {
			log.Printf("Found x-hidden-envs in the response: K: %q, V: %q", hiddenEnvsExtension, extension)
			return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
		}
	}

	return false
}

func (f *HiddenEnvsFilter) isRequestBodyHiddenForEnv(requestBody *openapi3.RequestBodyRef) bool {
	if requestBody == nil {
		return false
	}

	if f.isRemovedRef(requestBody.Ref) {
		return true
	}

	if extension, ok := requestBody.Extensions[hiddenEnvsExtension]; ok {
		log.Printf("Found x-hidden-envs: K: %q, V: %q", hiddenEnvsExtension, extension)
		return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
	}

	if requestBody.Value != nil {
		if extension, ok := requestBody.Value.Extensions[hiddenEnvsExtension]; ok {
			log.Printf("Found x-hidden-envs: K: %q, V: %q", hiddenEnvsExtension, extension)
			return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
		}
	}

	return false
}

func (f *HiddenEnvsFilter) isPathHiddenForEnv(pathItem *openapi3.PathItem) bool {
	if extension, ok := pathItem.Extensions[hiddenEnvsExtension]; ok {
		log.Printf("Found x-hidden-envs: K: %q, V: %q", hiddenEnvsExtension, extension)
		return isHiddenExtensionEqualToTargetEnv(extension, f.metadata.targetEnv)
	}
	return false
}

func isHiddenExtensionEqualToTargetEnv(extension any, target string) bool {
	if envs, ok := extension.(map[string]any); ok {
		if v, ok := envs[hiddenEnvsExtKey].(string); ok {
			log.Printf("Found x-hidden-envs: V: %q", v)
			// envs is a comma-separated list of environment names, for example "qa,stage,prod".
			for env := range strings.SplitSeq(v, ",") {
				if strings.TrimSpace(env) == target {
					return true
				}
			}
		}
	}
	return false
}

// isContentTypeHiddenForEnv returns true if the content type is hidden for the target environment.
func isContentTypeHiddenForEnv(contentType *openapi3.MediaType, targetEnv string) bool {
	if contentType == nil {
		return false
	}

	if extension, ok := contentType.Extensions[hiddenEnvsExtension]; ok {
		log.Printf("Found x-hidden-envs: K: %q, V: %q", hiddenEnvsExtension, extension)
		return isHiddenExtensionEqualToTargetEnv(extension, targetEnv)
	}

	return false
}
