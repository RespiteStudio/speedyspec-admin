/*
 * The directory sizes of the Info tab, as site-health.js's updateDirSizes() puts them in the page
 * (functional core: no Vue, no document). The answer is core's `GET wp-site-health/v1/directory-sizes`:
 * `{ <field id>: { size, debug, raw } }`.
 *
 * - withSizes(): the copy text with each `<name>: loading...` replaced by the size's `debug` text
 *   (else its `size`), with String.prototype.replace() as classic replaces it (the first marker of
 *   each name), so that the clipboard holds what classic's `data-clipboard-text` then holds.
 * - sizeCells(): the text of each size cell, for the entries that have a `size`, as classic sets
 *   `td.<field id>` only when `data[ name ].size` is set.
 */

const isObject = ( value ) => Boolean( value ) && typeof value === 'object' && ! Array.isArray( value );

/**
 * The copy text with the sizes in it, as updateDirSizes() changes `data-clipboard-text`.
 *
 * @param {string} copyText The copy text WordPress gives (`info.copyText`).
 * @param {object} sizes    The directory sizes answer, or nothing.
 * @return {string} The copy text.
 */
export function withSizes( copyText, sizes ) {
	let text = typeof copyText === 'string' ? copyText : '';
	if ( ! isObject( sizes ) ) {
		return text;
	}
	for ( const [ name, value ] of Object.entries( sizes ) ) {
		const shown = isObject( value ) ? value.debug || value.size : undefined;
		if ( typeof shown !== 'undefined' ) {
			text = text.replace( name + ': loading...', name + ': ' + shown );
		}
	}
	return text;
}

/**
 * The text of each size cell: `{ <field id>: size }` for the entries whose `size` is set.
 *
 * @param {object} sizes The directory sizes answer, or nothing.
 * @return {Object<string, string>} The cells' texts by field id.
 */
export function sizeCells( sizes ) {
	const cells = {};
	if ( ! isObject( sizes ) ) {
		return cells;
	}
	for ( const [ name, value ] of Object.entries( sizes ) ) {
		if ( isObject( value ) && value.size ) {
			cells[ name ] = String( value.size );
		}
	}
	return cells;
}
