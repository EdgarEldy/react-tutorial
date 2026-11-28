/**
 * Global test setup -- runs once before each test file.
 *
 * WHY a separate setup file?
 * @testing-library/jest-dom extends Vitest's expect() with custom matchers
 * like toBeInTheDocument(), toHaveValue(), toBeDisabled(), etc. These must
 * be imported before any test file runs. Registering them here, via the
 * setupFiles option in vite.config.ts, ensures they are available globally
 * without each test file needing its own import.
 */
import '@testing-library/jest-dom'
