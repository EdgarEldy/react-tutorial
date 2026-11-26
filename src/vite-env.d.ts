/// <reference types="vite/client" />

/**
 * Global JSX namespace re-export for React 19.
 *
 * WHY is this needed?
 * React 19 with the automatic JSX runtime (`jsx: "react-jsx"`) no longer
 * pollutes the global TypeScript namespace with `JSX`. Previously, importing
 * React would add the global `JSX` namespace as a side effect. With the new
 * transform this is gone, so using `JSX.Element` as a return type requires
 * either `import type { JSX } from 'react'` per file or this global augmentation.
 *
 * We use a global augmentation here (one file) rather than adding an import to
 * every component file, keeping the boilerplate low without hiding the intent.
 */
import type { JSX as ReactJSX } from 'react'

declare global {
  // Make JSX.Element, JSX.IntrinsicElements, etc. available without
  // an explicit React import in every component file.
  namespace JSX {
    type Element = ReactJSX.Element
    type IntrinsicElements = ReactJSX.IntrinsicElements
    type ElementClass = ReactJSX.ElementClass
    type IntrinsicAttributes = ReactJSX.IntrinsicAttributes
    type ElementAttributesProperty = ReactJSX.ElementAttributesProperty
    type ElementChildrenAttribute = ReactJSX.ElementChildrenAttribute
  }
}
