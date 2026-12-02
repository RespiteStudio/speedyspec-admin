/*
 * What the classic forms of WordPress Updates submit (update-core.php's `upgrade-plugins`,
 * `upgrade-themes` and `upgrade-translations` forms): a functional core under the sections'
 * imperative shell. Which boxes are checked is the user's, kept by list-table-parts/selection.js
 * (useSelection(), over the keys checkboxKeys() gives); every function here is pure.
 *
 * - A row is keyed as the form posts it: a plugin by its file, a theme by its stylesheet, a
 *   translation by its update ID (rowKey()).
 * - Only a row with a checkbox can be sent: WordPress gives none to a plugin or theme update that
 *   needs a newer PHP or WordPress (`checkbox` false), so it is never among the keys a select-all
 *   checks, and never submitted, whatever the selection holds. Every translation row has one.
 * - The translation form also posts every row's hidden `translations[]` field, so that WordPress
 *   defers the rows left unchecked (wp_process_translation_update_selection()).
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const KEYS = { plugins: 'file', themes: 'stylesheet', translations: 'id' };

/**
 * The key of a row, as the classic form posts it in `checked[]`. Pure.
 *
 * @param {'plugins'|'themes'|'translations'} kind The section.
 * @param {object}                            item The row, as WordPress gives it.
 * @return {string} The key, or '' when the row has none.
 */
export function rowKey( kind, item ) {
	const value = item?.[ KEYS[ kind ] ];
	return typeof value === 'string' ? value : '';
}

/**
 * The keys of the rows that have a checkbox, in row order: what Select All checks. Pure.
 *
 * @param {'plugins'|'themes'|'translations'} kind  The section.
 * @param {object[]}                          items The rows.
 * @return {string[]} The keys.
 */
export function checkboxKeys( kind, items ) {
	return list( items )
		.filter( ( item ) => kind === 'translations' || item?.checkbox === true )
		.map( ( item ) => rowKey( kind, item ) )
		.filter( ( key ) => key !== '' );
}

/**
 * What the classic form would post in `checked[]`: the checked rows that have a checkbox, in row
 * order. Pure.
 *
 * @param {'plugins'|'themes'|'translations'} kind     The section.
 * @param {object[]}                          items    The rows.
 * @param {string[]}                          selected The checked keys.
 * @return {string[]} The keys.
 */
export function submitted( kind, items, selected ) {
	const chosen = new Set( list( selected ) );
	return checkboxKeys( kind, items ).filter( ( key ) => chosen.has( key ) );
}

/**
 * The body of a translation run, as the classic form posts it: every row's ID (`translations[]`)
 * and the checked ones (`checked[]`). Pure.
 *
 * @param {object[]} items    The translation rows.
 * @param {string[]} selected The checked IDs.
 * @return {{translations: string[], checked: string[]}} The body's fields.
 */
export function translationBody( items, selected ) {
	return { translations: checkboxKeys( 'translations', items ), checked: submitted( 'translations', items, selected ) };
}
