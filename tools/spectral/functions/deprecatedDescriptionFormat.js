// The violation is applied only to deprecated objects (parameters and schemas/schema properties
// selected by the rule's `given` paths) that meet ALL of the following:
//   - the object is marked `deprecated: true`, and
//   - the object has a `description`, and
//   - that description has no paragraph starting with "Deprecated: " (capital D, colon, space).
// Paragraphs are separated by a blank line, as in Markdown and Go doc comments; a single newline does
// not start a new paragraph. This lets the original description be kept and followed by a
// "Deprecated: <explanation>" paragraph.
// It is NOT applied to:
//   - non-deprecated objects (`deprecated` missing or false),
//   - deprecated objects without a description (nothing would be copied into generated code),
//   - deprecated operations, which are out of scope for this rule.
const DEPRECATED_PREFIX = 'Deprecated: ';
const PARAGRAPH_SEPARATOR = /\r?\n[ \t]*\r?\n/;
const MAX_DESCRIPTION_PREVIEW_LENGTH = 80;

function hasDeprecatedParagraph(description) {
  return description.split(PARAGRAPH_SEPARATOR).some((paragraph) => paragraph.startsWith(DEPRECATED_PREFIX));
}

module.exports = function (input) {
  if (input?.deprecated !== true) {
    return;
  }

  const { description } = input;
  if (typeof description !== 'string' || hasDeprecatedParagraph(description)) {
    return;
  }

  const preview =
    description.length > MAX_DESCRIPTION_PREVIEW_LENGTH
      ? `${description.slice(0, MAX_DESCRIPTION_PREVIEW_LENGTH)}...`
      : description;

  return [
    {
      message: `Description of a deprecated parameter or schema must have a paragraph starting with "${DEPRECATED_PREFIX}" but was: "${preview}"`,
    },
  ];
};
