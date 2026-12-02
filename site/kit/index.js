/**
 * The component kit page modules import as `@wp-admin/kit`.
 *
 * `VERSION` follows semantic versioning: a minor release only adds components or props,
 * a major one may remove or change them, so a module can check what it needs.
 * 1.1.0 added InlineMarkup.
 * 1.2.0: Interpolate `tags` entries may be functions of their placeholders' arguments.
 * 1.3.0: LegacyHtml waits for the page's screen assets (`SCREEN_ASSETS`) before its own.
 * 1.4.0: LegacyHtml assets: styles load for their `media`, and inline CSS added later to a style applies.
 * 1.5.0: LegacyHtml's styles apply while the component is there (they stop applying when it goes).
 * 1.6.0 added InertHtml (HTML inserted without running its scripts or handlers).
 * 1.7.0: InlineMarkup `spans` keeps `span` with `class`, `title` and `aria-hidden` (icon labels).
 * 1.8.0: LegacyHtml `tag` accepts `tbody`: the HTML is parsed in a table context, so rows survive.
 * 1.9.0: InertHtml `classes` (the class names kept) and `linkTarget` (`_blank` on every kept link).
 * 1.10.0: InertHtml refills only when `html`, the `classes` values or `linkTarget` change by value.
 * 1.11.0: LegacyHtml instances run their scripts one at a time, in document order, whichever was mounted or ready first.
 * 1.12.0: A LegacyHtml turn never holds up another instance (refill, unmount, failure; `HOLD_MS` for one not ready).
 * 1.12.1: LegacyHtml neither runs nor waits for scripts a module browser never runs (`nomodule`, legacy `for`/`event`); a turn is bounded by `TURN_MS`; a replaced fill dispatches no event.
 * 1.13.0: decodeEntities/Interpolate know the named reference rarr (trunk's 1.11.0, renumbered when the Network batch merged).
 */
export const VERSION = '1.13.0';

export { default as Button } from './Button.js';
export { default as Notice } from './Notice.js';
export { default as TextField } from './TextField.js';
export { default as SelectField } from './SelectField.js';
export { default as CheckboxField } from './CheckboxField.js';
export { default as RadioGroup } from './RadioGroup.js';
export { default as FormTable } from './FormTable.js';
export { default as Spinner } from './Spinner.js';
export { default as Interpolate } from './Interpolate.js';
export { default as LegacyHtml } from './LegacyHtml.js';
export { default as InlineMarkup } from './InlineMarkup.js';
export { default as InertHtml } from './InertHtml.js';
