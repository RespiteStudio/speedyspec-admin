/*
 * What the Export form submits (wp-admin/export.php:186-339), as a functional core under the page:
 * the classic form's field names in its document order, each field's starting value, and the query
 * a GET of the form sends. The page's state starts from defaultFields(); the native form, a real
 * GET form, sends exportQuery() of that state, which its tests compare.
 *
 * The classic quirk is kept: export_add_js() only hides the filter lists of the other choices, so
 * every filter field is submitted, whichever choice is checked, and export.php reads only those of
 * the checked choice.
 */

/** The fields of each filter list, in the classic form's order; each list follows its choice's radio. */
export const FILTERS = {
	posts: [ 'cat', 'post_author', 'post_start_date', 'post_end_date', 'post_status' ],
	pages: [ 'page_author', 'page_start_date', 'page_end_date', 'page_status' ],
	attachment: [ 'attachment_start_date', 'attachment_end_date' ],
};

/** Every filter field, in the classic form's order: the post list's, the page list's, then Media's. */
export const FILTER_FIELDS = [ ...FILTERS.posts, ...FILTERS.pages, ...FILTERS.attachment ];

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const first = ( options ) => {
	const option = list( options ).find( ( item ) => item && typeof item.value === 'string' );
	return option ? option.value : null;
};

/**
 * Each filter field's starting value, as the classic form submits it untouched: a select without a
 * selected option submits its first option, so each select starts at its first option (`0`: "All"
 * or "&mdash; Select &mdash;"). An author list WordPress gives no options for has no select
 * (wp_dropdown_users() prints none without users): its field is null. Pure.
 *
 * @param {object} data The page's data (`categories`, `authors`, `statuses`).
 * @return {Object<string, string|null>} The value of each of FILTER_FIELDS.
 */
export function defaultFields( data ) {
	const statuses = first( data?.statuses ) ?? '0';
	return {
		cat: first( data?.categories ) ?? '0',
		post_author: first( data?.authors?.posts ),
		post_start_date: '0',
		post_end_date: '0',
		post_status: statuses,
		page_author: first( data?.authors?.pages ),
		page_start_date: '0',
		page_end_date: '0',
		page_status: statuses,
		attachment_start_date: '0',
		attachment_end_date: '0',
	};
}

/**
 * The query the classic form submits (a GET of form#export-filters), in its document order: the
 * fixed fields, then each choice in turn, its `content` when it is the checked one, then the fields
 * of the filter list that follows it (a null field is not in the form), then what `export_filters`
 * printed, then the submit button when it is the submitter. Pure.
 *
 * @param {object}                         form
 * @param {Object<string, string>}         [form.hidden]  The fixed fields (`download`), in order.
 * @param {Array<{value: string, filters: string|null}>} form.choices The choices, in order.
 * @param {string}                         form.content   The checked choice.
 * @param {Object<string, string|null>}    [form.fields]  The filter fields' values, by name.
 * @param {Array<{name: string, value: string}>} [form.extra] A plugin's fields, in order.
 * @param {string|null}                    [form.submit]  The submit button's value, when it submits.
 * @return {URLSearchParams} The query.
 */
export function exportQuery( { hidden = {}, choices = [], content, fields = {}, extra = [], submit = null } ) {
	const query = new URLSearchParams();
	for ( const [ name, value ] of Object.entries( hidden ?? {} ) ) {
		query.append( name, String( value ) );
	}
	for ( const choice of list( choices ) ) {
		if ( choice?.value === content ) {
			query.append( 'content', String( content ) );
		}
		const names = Object.hasOwn( FILTERS, String( choice?.filters ) ) ? FILTERS[ choice.filters ] : [];
		for ( const name of names ) {
			const value = fields?.[ name ];
			if ( value !== null && value !== undefined ) {
				query.append( name, String( value ) );
			}
		}
	}
	for ( const field of list( extra ) ) {
		if ( field && typeof field.name === 'string' && field.name !== '' ) {
			query.append( field.name, String( field.value ?? '' ) );
		}
	}
	if ( typeof submit === 'string' ) {
		query.append( 'submit', submit );
	}
	return query;
}
