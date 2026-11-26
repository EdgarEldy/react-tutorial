/**
 * Global type augmentation for Vitest + @testing-library/jest-dom.
 *
 * WHY this file exists:
 * @testing-library/jest-dom ships a subpath export `/vitest` that extends
 * Vitest's `Assertion` interface with custom DOM matchers such as
 * `toBeInTheDocument()`, `toHaveTextContent()`, and `toBeDisabled()`.
 * TypeScript only picks up module augmentations when they are reachable from
 * a file included in the compilation. A triple-slash reference here makes
 * the augmentation globally visible to every test file without requiring
 * individual imports per file.
 *
 * The runtime side is handled separately in src/test/setup.ts, which calls
 * `import '@testing-library/jest-dom'` to register the matchers with Vitest's
 * expect() before each test suite runs.
 */

/// <reference types="@testing-library/jest-dom/vitest" />
