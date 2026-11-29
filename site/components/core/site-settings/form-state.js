/*
 * What Edit Site's Settings form posts (network/site-settings.php): a functional core under the
 * Settings page's shell. Pure.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );

/** The kinds of row the classic form posts: an input and a textarea that are not disabled. */
const POSTED = new Set( [ 'text', 'textarea' ] );

/** Whether a row is a field the form posts (not `readonly`, not `code`). */
export const isPosted = ( option ) => POSTED.has( option?.kind ) && typeof option?.name === 'string';

/** The typed values when the form opens: each posted row's value, by name. */
export function initialValues( options ) {
	const values = {};
	for ( const option of list( options ).filter( isPosted ) ) {
		values[ option.name ] = text( option.value );
	}
	return values;
}

/**
 * The `option[...]` map the classic form posts: every posted row (not read-only, not code), in
 * the table's order, with its typed value (`values[ name ]`, else the row's own), then the Site
 * Upload Space Quota (`option[blog_upload_space]`, printed after the rows) when the form has it.
 * As PHP reads a post whose name repeats, the quota's value replaces a row of the same name in
 * its place.
 *
 * @param {Array<{name: string, kind: string, value: string}>} options The rows.
 * @param {Record<string,string>}                              values  The typed values, by name.
 * @param {{value: string}|null}                               [quota] The quota and its typed value, or null.
 * @return {Record<string,string>} The fields, by option name.
 */
export function classicFields( options, values, quota = null ) {
	const fields = {};
	for ( const option of list( options ).filter( isPosted ) ) {
		fields[ option.name ] = Object.hasOwn( values ?? {}, option.name ) ? text( values[ option.name ] ) : text( option.value );
	}
	if ( quota && typeof quota === 'object' ) {
		fields.blog_upload_space = text( quota.value );
	}
	return fields;
}
