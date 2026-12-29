// Copyright 2026 MongoDB Inc
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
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
	"testing"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const hiddenInProd = `"x-xgen-hidden-env": {"envs": "prod"}`

// applyHiddenEnvsOnJSON loads the spec the way ApplyFilters does (a JSON round trip, so $ref values are not
// resolved), applies HiddenEnvsFilter and returns the filtered spec as JSON.
func applyHiddenEnvsOnJSON(t *testing.T, targetEnv, spec string) (string, error) {
	t.Helper()

	oas := &openapi3.T{}
	require.NoError(t, json.Unmarshal([]byte(spec), oas))

	filter := HiddenEnvsFilter{oas: oas, metadata: &Metadata{targetEnv: targetEnv}}
	applyErr := filter.Apply()

	out, err := json.Marshal(oas)
	require.NoError(t, err)

	return string(out), applyErr
}

func specWithSchemas(schemas string) string {
	return fmt.Sprintf(`{"openapi": "3.0.1", "info": {"title": "test", "version": "1.0"}, "paths": {}, "components": {"schemas": {%s}}}`, schemas)
}

func specWithPaths(paths, components string) string {
	return fmt.Sprintf(`{"openapi": "3.0.1", "info": {"title": "test", "version": "1.0"}, "paths": {%s}, "components": {%s}}`, paths, components)
}

func TestHiddenEnvsFilter_NestedSchemas(t *testing.T) {
	t.Parallel()

	type testCase struct {
		name      string
		targetEnv string
		input     string
		expected  string
	}

	keywords := []string{"allOf", "oneOf", "anyOf"}
	tests := make([]testCase, 0, 2*len(keywords)+9)

	// A hidden property inside each composition keyword, the shape of eventBackfill in the log integration schemas.
	for _, keyword := range keywords {
		input := specWithSchemas(fmt.Sprintf(`
			"Base": {"type": "object"},
			"Request": {"%s": [
				{"$ref": "#/components/schemas/Base"},
				{"type": "object", "required": ["name", "eventBackfill"], "properties": {
					"name": {"type": "string"},
					"eventBackfill": {"type": "boolean", %s}
				}}
			]}`, keyword, hiddenInProd))

		tests = append(tests,
			testCase{
				name:      fmt.Sprintf("hidden property in %s is removed when the target env matches", keyword),
				targetEnv: "prod",
				input:     input,
				expected: specWithSchemas(fmt.Sprintf(`
					"Base": {"type": "object"},
					"Request": {"%s": [
						{"$ref": "#/components/schemas/Base"},
						{"type": "object", "required": ["name"], "properties": {"name": {"type": "string"}}}
					]}`, keyword)),
			},
			testCase{
				name:      fmt.Sprintf("hidden property in %s is kept without the extension when the target env does not match", keyword),
				targetEnv: "dev",
				input:     input,
				expected: specWithSchemas(fmt.Sprintf(`
					"Base": {"type": "object"},
					"Request": {"%s": [
						{"$ref": "#/components/schemas/Base"},
						{"type": "object", "required": ["name", "eventBackfill"], "properties": {
							"name": {"type": "string"},
							"eventBackfill": {"type": "boolean"}
						}}
					]}`, keyword)),
			},
		)
	}

	tests = append(tests,
		testCase{
			name:      "hidden oneOf branch is removed",
			targetEnv: "prod",
			input:     specWithSchemas(fmt.Sprintf(`"Value": {"oneOf": [{"type": "string"}, {"type": "integer", %s}]}`, hiddenInProd)),
			expected:  specWithSchemas(`"Value": {"oneOf": [{"type": "string"}]}`),
		},
		testCase{
			name:      "oneOf is removed when every branch is hidden",
			targetEnv: "prod",
			input:     specWithSchemas(fmt.Sprintf(`"Value": {"type": "object", "oneOf": [{"type": "integer", %s}]}`, hiddenInProd)),
			expected:  specWithSchemas(`"Value": {"type": "object"}`),
		},
		testCase{
			name:      "hidden property inside array items is removed",
			targetEnv: "prod",
			input: specWithSchemas(fmt.Sprintf(`"List": {"type": "array", "items": {"type": "object", "properties": {
				"a": {"type": "string"},
				"b": {"type": "string", %s}
			}}}`, hiddenInProd)),
			expected: specWithSchemas(`"List": {"type": "array", "items": {"type": "object", "properties": {"a": {"type": "string"}}}}`),
		},
		testCase{
			name:      "hidden additionalProperties schema is removed",
			targetEnv: "prod",
			input:     specWithSchemas(fmt.Sprintf(`"Map": {"type": "object", "additionalProperties": {"type": "string", %s}}`, hiddenInProd)),
			expected:  specWithSchemas(`"Map": {"type": "object"}`),
		},
		testCase{
			name:      "hidden property inside additionalProperties is removed",
			targetEnv: "prod",
			input: specWithSchemas(fmt.Sprintf(`"Map": {"type": "object", "additionalProperties": {"type": "object", "properties": {
				"a": {"type": "string"},
				"b": {"type": "string", %s}
			}}}`, hiddenInProd)),
			expected: specWithSchemas(`"Map": {"type": "object", "additionalProperties": {"type": "object", "properties": {"a": {"type": "string"}}}}`),
		},
		testCase{
			name:      "hidden not schema is removed",
			targetEnv: "prod",
			input:     specWithSchemas(fmt.Sprintf(`"Value": {"type": "string", "not": {"enum": ["a"], %s}}`, hiddenInProd)),
			expected:  specWithSchemas(`"Value": {"type": "string"}`),
		},
		testCase{
			name:      "hidden property that is a $ref with the extension next to it is removed",
			targetEnv: "prod",
			input: specWithSchemas(fmt.Sprintf(`
				"Base": {"type": "object"},
				"Request": {"type": "object", "properties": {"base": {"$ref": "#/components/schemas/Base", %s}}}`, hiddenInProd)),
			expected: specWithSchemas(`
				"Base": {"type": "object"},
				"Request": {"type": "object"}`),
		},
		testCase{
			name:      "extension next to a $ref is stripped when the target env does not match",
			targetEnv: "dev",
			input: specWithSchemas(fmt.Sprintf(`
				"Base": {"type": "object"},
				"Request": {"type": "object", "properties": {"base": {"$ref": "#/components/schemas/Base", %s}}}`, hiddenInProd)),
			expected: specWithSchemas(`
				"Base": {"type": "object"},
				"Request": {"type": "object", "properties": {"base": {"$ref": "#/components/schemas/Base"}}}`),
		},
		testCase{
			name:      "hidden property deep in nested compositions is removed",
			targetEnv: "prod",
			input: specWithSchemas(fmt.Sprintf(`"Deep": {"allOf": [{"type": "object", "properties": {
				"config": {"oneOf": [{"type": "object", "properties": {
					"a": {"type": "string"},
					"b": {"type": "string", %s}
				}}]}
			}}]}`, hiddenInProd)),
			expected: specWithSchemas(`"Deep": {"allOf": [{"type": "object", "properties": {
				"config": {"oneOf": [{"type": "object", "properties": {"a": {"type": "string"}}}]}
			}}]}`),
		},
	)

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got, err := applyHiddenEnvsOnJSON(t, tt.targetEnv, tt.input)
			require.NoError(t, err)
			assert.JSONEq(t, tt.expected, got)
		})
	}
}

func TestHiddenEnvsFilter_PathsAndComponents(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		targetEnv string
		input     string
		expected  string
	}{
		{
			name:      "hidden path and operation parameters are removed",
			targetEnv: "prod",
			input: specWithPaths(fmt.Sprintf(`"/test": {
				"parameters": [
					{"name": "a", "in": "query", "schema": {"type": "string"}},
					{"name": "b", "in": "query", "schema": {"type": "string"}, %[1]s}
				],
				"get": {
					"parameters": [
						{"name": "c", "in": "query", "schema": {"type": "string"}, %[1]s},
						{"name": "d", "in": "query", "schema": {"type": "string", %[1]s}}
					],
					"responses": {"200": {"description": "OK"}}
				}
			}`, hiddenInProd), ""),
			expected: specWithPaths(`"/test": {
				"parameters": [{"name": "a", "in": "query", "schema": {"type": "string"}}],
				"get": {"responses": {"200": {"description": "OK"}}}
			}`, ""),
		},
		{
			name:      "hidden fields in inline request and response schemas, and hidden headers, are removed",
			targetEnv: "prod",
			input: specWithPaths(fmt.Sprintf(`"/test": {"post": {
				"requestBody": {"content": {"application/json": {"schema": {"allOf": [{"type": "object", "properties": {
					"a": {"type": "string"},
					"b": {"type": "string", %[1]s}
				}}]}}}},
				"responses": {"200": {
					"description": "OK",
					"headers": {
						"X-Keep": {"schema": {"type": "string"}},
						"X-Hidden": {"schema": {"type": "string"}, %[1]s}
					},
					"content": {"application/json": {"schema": {"type": "array", "items": {"type": "object", "properties": {
						"a": {"type": "string"},
						"b": {"type": "string", %[1]s}
					}}}}}
				}}
			}}`, hiddenInProd), ""),
			expected: specWithPaths(`"/test": {"post": {
				"requestBody": {"content": {"application/json": {"schema": {"allOf": [{"type": "object", "properties": {
					"a": {"type": "string"}
				}}]}}}},
				"responses": {"200": {
					"description": "OK",
					"headers": {"X-Keep": {"schema": {"type": "string"}}},
					"content": {"application/json": {"schema": {"type": "array", "items": {"type": "object", "properties": {
						"a": {"type": "string"}
					}}}}}
				}}
			}}`, ""),
		},
		{
			name:      "content type whose inline schema is hidden is removed",
			targetEnv: "prod",
			input: specWithPaths(fmt.Sprintf(`"/test": {"get": {"responses": {"200": {"description": "OK", "content": {
				"application/json": {"schema": {"type": "string"}},
				"text/csv": {"schema": {"type": "string", %s}}
			}}}}}`, hiddenInProd), ""),
			expected: specWithPaths(`"/test": {"get": {"responses": {"200": {"description": "OK", "content": {
				"application/json": {"schema": {"type": "string"}}
			}}}}}`, ""),
		},
		{
			name:      "hidden component parameters, headers, request bodies and responses are removed, and nested fields filtered",
			targetEnv: "prod",
			input: specWithPaths("", fmt.Sprintf(`
				"parameters": {
					"keep": {"name": "keep", "in": "query", "schema": {"type": "string"}},
					"hidden": {"name": "hidden", "in": "query", "schema": {"type": "string"}, %[1]s}
				},
				"headers": {
					"Keep": {"schema": {"type": "string"}},
					"Hidden": {"schema": {"type": "string"}, %[1]s}
				},
				"requestBodies": {
					"Keep": {"content": {"application/json": {"schema": {"type": "object", "properties": {
						"a": {"type": "string"},
						"b": {"type": "string", %[1]s}
					}}}}},
					"Hidden": {"content": {"application/json": {"schema": {"type": "string"}}}, %[1]s}
				},
				"responses": {
					"Keep": {"description": "OK", "content": {"application/json": {"schema": {"oneOf": [
						{"type": "string"},
						{"type": "integer", %[1]s}
					]}}}},
					"Hidden": {"description": "OK", %[1]s}
				}`, hiddenInProd)),
			expected: specWithPaths("", `
				"parameters": {"keep": {"name": "keep", "in": "query", "schema": {"type": "string"}}},
				"headers": {"Keep": {"schema": {"type": "string"}}},
				"requestBodies": {"Keep": {"content": {"application/json": {"schema": {"type": "object", "properties": {
					"a": {"type": "string"}
				}}}}}},
				"responses": {"Keep": {"description": "OK", "content": {"application/json": {"schema": {"oneOf": [
					{"type": "string"}
				]}}}}}`),
		},
		{
			name:      "inline request body hidden on the body itself is removed",
			targetEnv: "prod",
			input: specWithPaths(fmt.Sprintf(`"/test": {"post": {
				"requestBody": {"content": {"application/json": {"schema": {"type": "string"}}}, %s},
				"responses": {"200": {"description": "OK"}}
			}}`, hiddenInProd), ""),
			expected: specWithPaths(`"/test": {"post": {"responses": {"200": {"description": "OK"}}}}`, ""),
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got, err := applyHiddenEnvsOnJSON(t, tt.targetEnv, tt.input)
			require.NoError(t, err)
			assert.JSONEq(t, tt.expected, got)
		})
	}
}

func TestHiddenEnvsFilter_LeftoverMarkers(t *testing.T) {
	t.Parallel()

	// The filter does not walk tags or extension values, so these markers are left for the check to catch.
	spec := fmt.Sprintf(`{
		"openapi": "3.0.1",
		"info": {"title": "test", "version": "1.0"},
		"tags": [{"name": "Tag", %[1]s}],
		"paths": {"/api/test": {"get": {
			"x-custom": {%[1]s},
			"responses": {"200": {"description": "OK"}}
		}}}
	}`, hiddenInProd)

	tests := []struct {
		name      string
		targetEnv string
		wantErr   []string
	}{
		{
			name:      "fails when markers for the target env are left",
			targetEnv: "prod",
			wantErr: []string{
				`2 x-xgen-hidden-env extensions for target env "prod" remain after filtering`,
				"#/paths/~1api~1test/get/x-custom",
				"#/tags/0",
			},
		},
		{
			name:      "passes when the markers left are for another env",
			targetEnv: "dev",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			_, err := applyHiddenEnvsOnJSON(t, tt.targetEnv, spec)
			if len(tt.wantErr) == 0 {
				require.NoError(t, err)
				return
			}

			require.Error(t, err)
			for _, want := range tt.wantErr {
				assert.Contains(t, err.Error(), want)
			}
		})
	}
}

func TestHiddenEnvsFilter_RefsToRemovedComponents(t *testing.T) {
	t.Parallel()

	input := specWithPaths(`"/test": {"post": {
		"parameters": [
			{"$ref": "#/components/parameters/Keep"},
			{"$ref": "#/components/parameters/Hidden"},
			{"$ref": "#/components/parameters/HiddenSchema"}
		],
		"requestBody": {"$ref": "#/components/requestBodies/Hidden"},
		"responses": {
			"200": {
				"description": "OK",
				"headers": {"X-Hidden": {"$ref": "#/components/headers/Hidden"}},
				"content": {"application/json": {"schema": {"$ref": "#/components/schemas/Request"}}}
			},
			"400": {"$ref": "#/components/responses/Hidden"}
		}
	}}`, fmt.Sprintf(`
		"schemas": {
			"Request": {"type": "object", "required": ["keep", "hidden"], "properties": {
				"keep": {"$ref": "#/components/schemas/Keep"},
				"hidden": {"$ref": "#/components/schemas/Hidden"},
				"composed": {"allOf": [{"$ref": "#/components/schemas/Keep"}, {"$ref": "#/components/schemas/Hidden"}]}
			}},
			"Keep": {"type": "string"},
			"Hidden": {"type": "string", %[1]s}
		},
		"parameters": {
			"Keep": {"name": "keep", "in": "query", "schema": {"type": "string"}},
			"Hidden": {"name": "hidden", "in": "query", "schema": {"type": "string"}, %[1]s},
			"HiddenSchema": {"name": "hiddenSchema", "in": "query", "schema": {"$ref": "#/components/schemas/Hidden"}}
		},
		"headers": {"Hidden": {"schema": {"type": "string"}, %[1]s}},
		"requestBodies": {"Hidden": {"content": {"application/json": {"schema": {"type": "string"}}}, %[1]s}},
		"responses": {"Hidden": {"description": "Bad request", %[1]s}}`, hiddenInProd))

	expected := specWithPaths(`"/test": {"post": {
		"parameters": [{"$ref": "#/components/parameters/Keep"}],
		"responses": {"200": {
			"description": "OK",
			"content": {"application/json": {"schema": {"$ref": "#/components/schemas/Request"}}}
		}}
	}}`, `
		"schemas": {
			"Request": {"type": "object", "required": ["keep"], "properties": {
				"keep": {"$ref": "#/components/schemas/Keep"},
				"composed": {"allOf": [{"$ref": "#/components/schemas/Keep"}]}
			}},
			"Keep": {"type": "string"}
		},
		"parameters": {"Keep": {"name": "keep", "in": "query", "schema": {"type": "string"}}}`)

	got, err := applyHiddenEnvsOnJSON(t, "prod", input)
	require.NoError(t, err)
	assert.JSONEq(t, expected, got)
}

func TestHiddenEnvsFilter_NilComponentEntries(t *testing.T) {
	t.Parallel()

	oas := &openapi3.T{
		Paths: openapi3.NewPaths(),
		Components: &openapi3.Components{
			Schemas:       openapi3.Schemas{"Nil": nil},
			Parameters:    openapi3.ParametersMap{"Nil": nil},
			Headers:       openapi3.Headers{"Nil": nil},
			RequestBodies: openapi3.RequestBodies{"Nil": nil},
			Responses:     openapi3.ResponseBodies{"Nil": nil},
		},
	}

	filter := HiddenEnvsFilter{oas: oas, metadata: &Metadata{targetEnv: "prod"}}
	require.NotPanics(t, func() { require.NoError(t, filter.Apply()) })
}

func TestIsHiddenExtensionEqualToTargetEnv(t *testing.T) {
	t.Parallel()

	tests := []struct {
		envs   string
		target string
		want   bool
	}{
		{envs: "prod", target: "prod", want: true},
		{envs: "qa,stage,prod", target: "prod", want: true},
		{envs: "qa, stage, prod", target: "stage", want: true},
		{envs: "preprod", target: "prod", want: false},
		{envs: "prod-gov", target: "prod", want: false},
		{envs: "qa,stage", target: "prod", want: false},
		{envs: "", target: "prod", want: false},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("%q in %q", tt.target, tt.envs), func(t *testing.T) {
			t.Parallel()

			got := isHiddenExtensionEqualToTargetEnv(map[string]any{hiddenEnvsExtKey: tt.envs}, tt.target)
			assert.Equal(t, tt.want, got)
		})
	}
}
