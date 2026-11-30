// What wp_admin_get_privacy_requests() and the privacy request routes answer
// (wp-includes/admin/privacy-requests-page.php, class-wp-rest-admin-privacy-requests-controller.php),
// built for the request pages' component tests, and the page mounted the way the router mounts it.
// A test passes what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';
import { column } from '../../helpers/list-table.mjs';

export { column, settle };

export const EXPORT = 'export_personal_data';
export const ERASE = 'remove_personal_data';

const FILES = { [ EXPORT ]: 'export-personal-data.php', [ ERASE ]: 'erase-personal-data.php' };
const STATUS_LABELS = { 'request-pending': 'Pending', 'request-confirmed': 'Confirmed', 'request-failed': 'Failed', 'request-completed': 'Completed' };
const NEXT_STEPS = { 'request-pending': 'waiting', 'request-failed': 'retry', 'request-completed': 'remove' };

/** The bulk route call of one request (_wp_admin_privacy_requests_bulk_request()). */
export const bulkRequest = ( type, action, id ) => ( { method: 'POST', path: 'privacy/requests/bulk', body: { type, action, ids: [ id ] } } );

/** A row of the list (wp_admin_privacy_requests_row()). `over` replaces any of its keys. */
export function row( id, { type = EXPORT, status = 'request-confirmed', email = 'requester-' + id + '@example.org', ...over } = {} ) {
	const exporting = type === EXPORT;
	let nextStep = null;
	if ( status === 'request-confirmed' ) {
		nextStep = { kind: exporting ? 'send-export' : 'erase' };
	} else if ( NEXT_STEPS[ status ] === 'remove' ) {
		nextStep = { kind: 'remove', request: bulkRequest( type, 'delete', id ) };
	} else if ( NEXT_STEPS[ status ] ) {
		nextStep = { kind: NEXT_STEPS[ status ] };
	}
	return {
		id,
		email,
		mailto: 'mailto:' + email,
		checkboxLabel: 'Select ' + email,
		rowHeaderLabel: email,
		rowClasses: [ 'status-' + status ],
		status: { key: status, label: STATUS_LABELS[ status ] ?? '-', date: status === 'request-confirmed' || status === 'request-completed' ? '2 mins ago' : null },
		requested: '5 mins ago',
		nextStep,
		actions: {
			download: exporting,
			forceErase: ! exporting && status !== 'request-confirmed',
			complete: status === 'request-completed' ? null : { request: bulkRequest( type, 'complete', id ), label: 'Mark export request for “' + email + '” as completed.' },
		},
		cells: {},
		...over,
	};
}

const sortable = ( orderby, url, initialDesc = false ) => ( { orderby, initialDesc, abbr: '', description: '', url } );

/** The state texts of the rows (_wp_admin_privacy_requests_labels()). */
export function labels( type = EXPORT ) {
	const common = { waiting: 'Waiting for confirmation', retry: 'Retry', remove: 'Remove request', complete: 'Complete request' };
	if ( type === EXPORT ) {
		return {
			...common,
			download: { idle: 'Download personal data', processing: 'Downloading data...', success: 'Download personal data again', failed: 'Download failed.', retry: 'Retry' },
			sendExport: { idle: 'Send export link', processing: 'Sending email...', success: 'Email sent.', failed: 'Email could not be sent.', retry: 'Retry' },
		};
	}
	return {
		...common,
		forceErase: { idle: 'Force erase personal data', processing: 'Erasing data...', success: 'Erasure completed.', failed: 'Force erasure has failed.', retry: 'Retry' },
		erase: { idle: 'Erase personal data', processing: 'Erasing data...', success: 'Erasure completed.', failed: 'Data erasure has failed.', retry: 'Retry' },
	};
}

/** The list (`list` of the page data and of each write's answer). `over` replaces any of its keys. */
export function listData( type = EXPORT, over = {} ) {
	const file = FILES[ type ];
	const exporting = type === EXPORT;
	const items = over.items ?? [ row( 7, { type, status: 'request-pending' } ), row( 8, { type } ), row( 9, { type, status: 'request-completed' } ) ];
	return {
		query: {},
		headings: exporting
			? { views: 'Filter export personal data list', pagination: 'Export personal data list navigation', list: 'Export personal data list' }
			: { views: 'Filter erase personal data list', pagination: 'Erase personal data list navigation', list: 'Erase personal data list' },
		columns: [
			column( 'cb', '' ),
			column( 'email', 'Requester', { primary: true, sortable: sortable( 'requester', file + '?orderby=requester&order=asc' ) } ),
			column( 'status', 'Status' ),
			column( 'created_timestamp', 'Requested', { sortable: sortable( 'requested', file + '?orderby=requested&order=asc' ) } ),
			column( 'next_steps', 'Next steps' ),
		],
		caption: null,
		classes: [ 'widefat', 'fixed', 'striped', 'table-view-list', 'privacy_requests' ],
		views: [
			{ key: 'all', label: 'All (3)', labelHtml: 'All <span class="count">(3)</span>', count: 3, url: file, current: true },
			{ key: 'request-pending', label: 'Pending (1)', labelHtml: 'Pending <span class="count">(1)</span>', count: 1, url: file + '?filter-status=request-pending', current: false },
			{ key: 'request-confirmed', label: 'Confirmed (1)', labelHtml: 'Confirmed <span class="count">(1)</span>', count: 1, url: file + '?filter-status=request-confirmed', current: false },
			{ key: 'request-completed', label: 'Completed (1)', labelHtml: 'Completed <span class="count">(1)</span>', count: 1, url: file + '?filter-status=request-completed', current: false },
		],
		viewsHtml: null,
		bulkActions: [ { value: 'resend', label: 'Resend confirmation requests' }, { value: 'complete', label: 'Mark requests as completed' }, { value: 'delete', label: 'Delete requests' } ],
		search: { shown: true, value: '', label: 'Search Requests', inputId: 'requests-search-input', keep: [] },
		pagination: { total: items.length, totalText: items.length + ' items', perPage: 20, page: 1, pages: 1, pagesText: '1', links: { first: null, prev: null, next: null, last: null } },
		screenOptions: null,
		items,
		noItems: 'No items found.',
		...over,
	};
}

/** The page's data. `over` replaces any of its keys. */
export function requestsData( type = EXPORT, over = {} ) {
	const exporting = type === EXPORT;
	return {
		type,
		title: exporting ? 'Export Personal Data' : 'Erase Personal Data',
		intro: exporting
			? 'This tool helps site owners comply with local laws and regulations by exporting known data for a given user in a .zip file.'
			: 'This tool helps site owners comply with local laws and regulations by deleting or anonymizing known data for a given user.',
		bodyClasses: [ exporting ? 'export-personal-data-php' : 'erase-personal-data-php' ],
		form: {
			heading: exporting ? 'Add Data Export Request' : 'Add Data Erasure Request',
			userLabel: 'Username or email address',
			confirmHeading: 'Confirmation email',
			confirmLabel: exporting ? 'Send personal data export confirmation email.' : 'Send personal data erasure confirmation email.',
			submit: 'Send Request',
		},
		list: listData( type ),
		runners: { count: 2 },
		labels: labels( type ),
		...over,
	};
}

export const loadContracts = () => fillContracts( [ 'privacy-requests', 'list-table', 'list-table-search', 'list-table-nav', 'list-table-views' ] );

/** A host that records what the page gives it: notices, speech, the router's targets, the frame's titles and assigned locations. */
export function host( type = EXPORT, search = '' ) {
	const record = { notices: [], dismissed: [], spoken: [], navigated: [], followed: [], refreshed: 0, titles: [], assigned: [] };
	record.provide = {
		notices: {
			add: ( notice ) => {
				record.notices.push( notice );
				return 'notice-' + record.notices.length;
			},
			dismiss: ( id ) => record.dismissed.push( id ),
		},
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url ) => record.navigated.push( url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {
				record.refreshed++;
			},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/' + FILES[ type ], search },
		assignLocation: ( url ) => record.assigned.push( url ),
	};
	return record;
}

/**
 * Mounts a request page (`core/privacy-requests`) with `data`; `provide` adds to what it injects.
 * `wrapper.show( next )` gives the page new data, as the router does for a new visit.
 */
export async function mountRequests( data = requestsData(), record = host( data.type ), provide = {} ) {
	const file = FILES[ data.type ] ?? FILES[ EXPORT ];
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/privacy-requests', data: shown.value, page: { path: file, title: data.title } } ) }, {
		provide: { ...record.provide, ...provide },
	} );
	await settle();
	wrapper.record = record;
	wrapper.show = async ( next ) => {
		shown.value = next;
		await settle();
	};
	return wrapper;
}

/** The ids of the request rows shown, in order. */
export const rowIds = ( wrapper ) => wrapper.findAll( '#the-list > tr[id^="request-"]' ).map( ( tr ) => Number( tr.attributes( 'id' ).slice( 8 ) ) );

/** The visible state span of an action (`export-personal-data` or `remove-personal-data` element). */
export const shownState = ( element ) => element.findAll( ':scope > span' ).filter( ( span ) => ! span.classes( 'hidden' ) ).map( ( span ) => span.classes().find( ( name ) => /-(idle|processing|success|failed)$/.test( name ) ) );

/** An API error as runtime/api.js throws it. */
export const apiError = ( message, { status = 400, code = 'privacy_step_failed' } = {} ) => Object.assign( new Error( message ), { status, code } );
