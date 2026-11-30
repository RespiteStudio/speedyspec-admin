// What wp_admin_get_export() answers for Export (wp-includes/admin/export-page.php), built for the
// Export page's component tests, and the page mounted the way the router mounts it. A test passes
// what differs.
import { h, isRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { noticeElementId } from '../../../site/runtime/notices.js';

export { settle };

/** The `content` choices, with the fixture's `can_export` post type (`detached_book`). */
export const CHOICES = [
	{ value: 'all', label: 'All content', filters: null },
	{ value: 'posts', label: 'Posts', filters: 'posts' },
	{ value: 'pages', label: 'Pages', filters: 'pages' },
	{ value: 'detached_book', label: 'Fixture books', filters: null },
	{ value: 'attachment', label: 'Media', filters: 'attachment' },
];

/** The `post_status` and `page_status` options: get_post_stati( internal false ). */
export const STATUSES = [
	{ value: '0', label: 'All' },
	{ value: 'publish', label: 'Published' },
	{ value: 'future', label: 'Scheduled' },
	{ value: 'draft', label: 'Draft' },
	{ value: 'pending', label: 'Pending' },
	{ value: 'private', label: 'Private' },
	{ value: 'trash', label: 'Trash' },
];

/** The page's data. `over` replaces any of its keys. */
export const exportData = ( over = {} ) => ( {
	title: 'Export',
	bodyClasses: [ 'export-php' ],
	download: { action: 'export.php', hidden: { download: 'true' } },
	choices: CHOICES,
	categories: [
		{ value: '0', label: 'All' },
		{ value: '1', label: 'Uncategorized' },
		{ value: '7', label: 'Marked category' },
	],
	authors: {
		posts: [ { value: '0', label: 'All' }, { value: '1', label: 'admin (admin)' }, { value: '5', label: 'Marked Author (marked)' } ],
		pages: [ { value: '0', label: 'All' }, { value: '1', label: 'admin (admin)' } ],
	},
	months: {
		post: [ { value: '2026-11', label: 'November 2026' }, { value: '2025-03', label: 'March 2025' } ],
		page: [ { value: '2026-10', label: 'October 2026' } ],
		attachment: [ { value: '2026-09', label: 'September 2026' } ],
	},
	statuses: STATUSES,
	filtersHtml: null,
	...over,
} );

export const loadContracts = () => fillContracts( [ 'export' ] );

/**
 * A host that records what the page gives it: notices (each renders an element, as the page
 * notices do, so a test can see which one has the focus), dismissals, speech and the frame's titles.
 */
export function host() {
	const record = { notices: [], dismissed: [], spoken: [], titles: [] };
	record.provide = {
		notices: {
			add: ( notice ) => {
				record.notices.push( notice );
				const id = 'notice-' + record.notices.length;
				const element = document.createElement( 'div' );
				element.id = noticeElementId( id );
				element.tabIndex = -1;
				document.body.appendChild( element );
				return id;
			},
			dismiss: ( id ) => record.dismissed.push( id ),
		},
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/export.php', search: '' },
	};
	return record;
}

/** Mounts Export (`core/export`) with `data` (or a ref of it, for a new visit's data). */
export async function mountExport( data = exportData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/export', data: isRef( data ) ? data.value : data, page: { path: 'export.php', title: 'Export' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** The form's `content` radio of `value`. */
export const radio = ( wrapper, value ) => wrapper.find( `form#export-filters input[type="radio"][name="content"][value="${ value }"]` );

/** Checks the `content` radio of `value`, as a click does. */
export async function choose( wrapper, value ) {
	await radio( wrapper, value ).setValue( true );
	await settle();
}

/** Whether a filter list is shown (not `display: none`, as export_add_js() hides them). */
export const shown = ( wrapper, id ) => wrapper.find( '#' + id ).element.style.display !== 'none';

/** The options of the select `name`, as `[ value, text ]`. */
export const options = ( wrapper, name ) => wrapper.findAll( `select[name="${ name }"] option` ).map( ( option ) => [ option.attributes( 'value' ), option.text() ] );

/** The query the form submits with Download Export File as the submitter. */
export function submitted( wrapper ) {
	const form = wrapper.find( 'form#export-filters' ).element;
	return new URLSearchParams( new FormData( form, form.querySelector( '#submit' ) ) ).toString();
}

/**
 * The classic form's query, in its document order (export.php:186-339): `download`, then each
 * choice's radio (the checked one is `content`) followed by its filter list's fields, then
 * `extra`, then the submit button. `values` replace the defaults (0).
 */
export function classicQuery( content, values = {}, extra = [] ) {
	const fields = {
		cat: '0',
		post_author: '0',
		post_start_date: '0',
		post_end_date: '0',
		post_status: '0',
		page_author: '0',
		page_start_date: '0',
		page_end_date: '0',
		page_status: '0',
		attachment_start_date: '0',
		attachment_end_date: '0',
		...values,
	};
	const after = {
		posts: [ 'cat', 'post_author', 'post_start_date', 'post_end_date', 'post_status' ],
		pages: [ 'page_author', 'page_start_date', 'page_end_date', 'page_status' ],
		attachment: [ 'attachment_start_date', 'attachment_end_date' ],
	};
	const pairs = [ [ 'download', 'true' ] ];
	for ( const choice of CHOICES ) {
		if ( choice.value === content ) {
			pairs.push( [ 'content', content ] );
		}
		for ( const name of after[ choice.value ] ?? [] ) {
			pairs.push( [ name, fields[ name ] ] );
		}
	}
	return new URLSearchParams( [ ...pairs, ...extra, [ 'submit', 'Download Export File' ] ] ).toString();
}
