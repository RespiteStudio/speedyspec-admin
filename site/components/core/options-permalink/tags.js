/**
 * The structure tag buttons of Permalink Settings as data: what pressing one does to the
 * custom structure, as core's common.js does it (wp-admin/js/common.js, "Update custom
 * permalink structure via buttons"). No Vue, no document: the page applies the result
 * (it puts the value in the field, checks Custom Structure after an insert, moves the
 * caret when the field had focus, and says the tag's text in the live region).
 */

/**
 * A tag as it is written in a structure: `%name%`. The bare name (`name`) is the same tag.
 *
 * @param {string} tag Tag, with or without its percent signs.
 * @return {string} The tag with its percent signs.
 */
export function tagToken( tag ) {
	const text = String( tag ?? '' );
	return /^%.*%$/.test( text ) && text.length > 1 ? text : `%${ text }%`;
}

/**
 * Whether the structure has the tag, which marks its button as used.
 *
 * @param {string} value Custom structure.
 * @param {string} tag   Tag, with or without its percent signs.
 * @return {boolean} Whether it is used.
 */
export function tagUsed( value, tag ) {
	return String( value ?? '' ).includes( tagToken( tag ) );
}

/**
 * The structure after pressing a tag's button.
 *
 * A tag the structure has is removed with the slash after it (only there, as classic), and a
 * structure left as `/` becomes empty. Otherwise the tag is inserted over the selection,
 * with a slash before it and after it where the structure has none; when the field never
 * had focus and its selection is at the start, at the end of the structure.
 *
 * @param {string} value Custom structure.
 * @param {string} tag   Tag, with or without its percent signs.
 * @param {object} [selection]
 * @param {number}  [selection.selectionStart] Start of the field's selection.
 * @param {number}  [selection.selectionEnd]   End of the field's selection.
 * @param {boolean} [selection.focused]        Whether the field has had focus.
 * @return {{value: string, caret: number|null, speak: 'added'|'removed'}} The new structure,
 *         where the caret goes after an insert (null after a removal), and which text to say.
 */
export function toggleTag( value, tag, { selectionStart = 0, selectionEnd = 0, focused = false } = {} ) {
	const structure = String( value ?? '' );
	const token = tagToken( tag );

	if ( structure.includes( token ) ) {
		const removed = structure.replace( token + '/', '' );
		return { value: removed === '/' ? '' : removed, caret: null, speak: 'removed' };
	}

	let start = Number.isInteger( selectionStart ) ? selectionStart : 0;
	let end = Number.isInteger( selectionEnd ) ? selectionEnd : 0;
	if ( ! focused && start === 0 && end === 0 ) {
		start = end = structure.length;
	}
	start = Math.min( Math.max( start, 0 ), structure.length );
	end = Math.min( Math.max( end, start ), structure.length );

	const before = structure.slice( 0, start );
	let text = token;
	if ( before.slice( -1 ) !== '/' ) {
		text = '/' + text;
	}
	if ( structure.slice( end, end + 1 ) !== '/' ) {
		text = text + '/';
	}

	return { value: before + text + structure.slice( end ), caret: ( before + text ).length, speak: 'added' };
}
