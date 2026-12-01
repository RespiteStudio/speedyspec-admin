/** @jest-environment jsdom */
// The request pages (core/privacy-requests) as WordPress's data describes them
// (wp-admin/export-personal-data.php, erase-personal-data.php, the request list tables): the
// heading's intro, the add form, the views, search, the list with its core cells and plugin cells,
// the row actions and next steps each row has, and the writes of the row actions (Complete
// request, Remove request, Retry), whose answers replace the list in place.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/privacy-requests.js';
import { ERASE, EXPORT, apiError, column, host, listData, loadContracts, mountRequests, requestsData, row, rowIds, settle, shownState } from './data.mjs';

const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

const cellText = ( wrapper, id, key ) => wrapper.find( '#request-' + id + ' td.column-' + key ).text().replace( /\s+/g, ' ' ).trim();

test( 'the contract: a page, two segments, 1.0.0, data and page', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ) ] ).toEqual( [ 'core/privacy-requests', '1.0.0', true, [ 'data', 'page' ] ] );
} );

test( 'page from data: the intro, the header end, the add form, the views, the search form and the list, in classic order', async () => {
	const wrapper = await mountRequests();
	const root = wrapper.find( '.wp-admin-privacy-requests' );
	expect( [
		root.classes( 'nosubsub' ),
		root.element.firstElementChild.tagName,
		root.find( ':scope > p' ).text(),
		root.find( 'hr.wp-header-end' ).exists(),
		[ ...root.element.children ].map( ( child ) => child.tagName.toLowerCase() + ( child.className ? '.' + child.className.split( ' ' )[ 0 ] : '' ) ),
	] ).toEqual( [
		true,
		'P',
		'This tool helps site owners comply with local laws and regulations by exporting known data for a given user in a .zip file.',
		true,
		[ 'p', 'hr.wp-header-end', 'div.wp-admin-privacy-requests-notices', 'form.wp-privacy-request-form', 'hr', 'h2.screen-reader-text', 'ul.subsubsub', 'form.search-form', 'form.wp-admin-privacy-requests-list' ],
	] );
} );

test( 'page from data: the frame\'s title and the body class while shown, gone after', async () => {
	const wrapper = await mountRequests();
	const shown = [ document.body.classList.contains( 'export-personal-data-php' ), wrapper.record.titles ];
	wrapper.unmount();
	expect( [ ...shown, document.body.classList.contains( 'export-personal-data-php' ) ] ).toEqual( [ true, [ 'Export Personal Data' ], false ] );
} );

test( 'page from data: the views with their counts, the current one marked', async () => {
	const wrapper = await mountRequests();
	expect( wrapper.findAll( 'ul.subsubsub li a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ), a.classes( 'current' ) ] ) ).toEqual( [
		[ 'All (3)', '/wp-admin/export-personal-data.php', true ],
		[ 'Pending (1)', '/wp-admin/export-personal-data.php?filter-status=request-pending', false ],
		[ 'Confirmed (1)', '/wp-admin/export-personal-data.php?filter-status=request-confirmed', false ],
		[ 'Completed (1)', '/wp-admin/export-personal-data.php?filter-status=request-completed', false ],
	] );
} );

test( 'page from data: the table\'s columns, rows and core cells', async () => {
	const wrapper = await mountRequests();
	expect( [
		wrapper.findAll( 'thead th' ).map( ( th ) => th.attributes( 'id' ) ),
		rowIds( wrapper ),
		wrapper.find( '#request-8' ).classes( 'status-request-confirmed' ),
		wrapper.find( '#request-8 .column-email > a' ).attributes( 'href' ),
		wrapper.find( '#request-8 .column-email > a' ).text(),
		wrapper.find( '#request-8 .status-label.status-request-confirmed' ).text(),
		wrapper.find( '#request-8 .status-label .status-date' ).text(),
		cellText( wrapper, 8, 'created_timestamp' ),
		wrapper.find( '#cb-select-8' ).attributes( 'name' ),
	] ).toEqual( [
		[ 'email', 'status', 'created_timestamp', 'next_steps' ],
		[ 7, 8, 9 ],
		true,
		'mailto:requester-8@example.org',
		'requester-8@example.org',
		'Confirmed2 mins ago',
		'2 mins ago',
		'5 mins ago',
		'request_id[]',
	] );
} );

test( 'page from data: emails are text, a mailto link only when it is one', async () => {
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items: [ row( 7, { email: '<img src=x onerror="window.__ran=1">@example.org', mailto: 'javascript:alert(1)' } ) ] } ) } ) );
	expect( [ wrapper.find( '#request-7 .column-email > a' ).attributes( 'href' ), wrapper.find( '#request-7 img' ).exists(), window.__ran ] ).toEqual( [ '#', false, undefined ] );
} );

test( 'page from data: a plugin column\'s cell is its HTML (LegacyHtml)', async () => {
	const list = listData( EXPORT, {
		columns: [ ...listData().columns, column( 'detached_fixture', 'Fixture column', { core: false } ) ],
		items: [ row( 7, { cells: { detached_fixture: { html: '<em>Fixture cell 7</em>' } } } ) ],
	} );
	const wrapper = await mountRequests( requestsData( EXPORT, { list } ) );
	expect( wrapper.find( '#request-7 td.column-detached_fixture em' ).text() ).toBe( 'Fixture cell 7' );
} );

test( 'page from data: a failed read says so and shows no form', async () => {
	const wrapper = await mountRequests( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-privacy-requests-failed' ).text(), wrapper.find( 'form' ).exists() ] ).toEqual( [ 'The personal data requests could not be loaded.', false ] );
} );

test( 'next steps: pending waits, confirmed has Send export link, failed has Retry, completed has Remove request', async () => {
	const items = [ row( 7, { status: 'request-pending' } ), row( 8 ), row( 9, { status: 'request-failed' } ), row( 10, { status: 'request-completed' } ) ];
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items } ) } ) );
	expect( [
		cellText( wrapper, 7, 'next_steps' ),
		shownState( wrapper.find( '#request-8 td.column-next_steps div.export-personal-data' ) ),
		wrapper.find( '#request-8 td.column-next_steps .export-personal-data-idle button.button-link' ).text(),
		wrapper.find( '#request-9 td.column-next_steps button' ).attributes( 'id' ),
		wrapper.find( '#request-9 td.column-next_steps button' ).text(),
		wrapper.find( '#request-10 td.column-next_steps a' ).text(),
	] ).toEqual( [ 'Waiting for confirmation', [ 'export-personal-data-idle' ], 'Send export link', 'privacy_action_email_retry[9]', 'Retry', 'Remove request' ] );
} );

test( 'next steps: an expired pending request read as failed shows as Failed, with Retry', async () => {
	const items = [ row( 7, { status: 'request-failed' } ) ];
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items } ) } ) );
	expect( [ wrapper.find( '#request-7' ).classes( 'status-request-failed' ), wrapper.find( '#request-7 .status-label' ).text(), wrapper.find( '#request-7 td.column-next_steps button' ).text() ] ).toEqual( [ true, 'Failed', 'Retry' ] );
} );

test( 'next steps: on the erase screen, confirmed has Erase personal data', async () => {
	const wrapper = await mountRequests( requestsData( ERASE ) );
	expect( [ shownState( wrapper.find( '#request-8 td.column-next_steps div.remove-personal-data' ) ), wrapper.find( '#request-8 .remove-personal-data-idle button' ).text() ] ).toEqual( [ [ 'remove-personal-data-idle' ], 'Erase personal data' ] );
} );

test( 'row actions: an export has Download personal data and, unless completed, Complete request', async () => {
	const wrapper = await mountRequests();
	const actions = ( id ) => wrapper.findAll( '#request-' + id + ' .row-actions > span' ).map( ( span ) => span.classes()[ 0 ] );
	expect( [ actions( 7 ), actions( 9 ), wrapper.find( '#request-7 a.complete-request' ).attributes( 'aria-label' ) ] ).toEqual( [
		[ 'download-data', 'complete-request' ],
		[ 'download-data' ],
		'Mark export request for “requester-7@example.org” as completed.',
	] );
} );

test( 'row actions: an erasure not confirmed has Force erase personal data; a confirmed one does not', async () => {
	const wrapper = await mountRequests( requestsData( ERASE ) );
	const actions = ( id ) => wrapper.findAll( '#request-' + id + ' .row-actions > span' ).map( ( span ) => span.classes()[ 0 ] );
	expect( [ actions( 7 ), actions( 8 ), actions( 9 ) ] ).toEqual( [ [ 'remove-data', 'complete-request' ], [ 'complete-request' ], [ 'remove-data' ] ] );
} );

test( 'row actions: Complete request posts its bulk call with the type and the list\'s query, shows the notices and replaces the list', async () => {
	const fresh = listData( EXPORT, { query: { s: 'x' }, items: [ row( 7, { status: 'request-completed' } ) ] } );
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'bulk_action', markup: '1 request marked as complete.' } ], list: fresh } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { query: { s: 'x' } } ) } ) );
	await wrapper.find( '#request-7 a.complete-request' ).trigger( 'click' );
	await settle();
	expect( [
		api.calls,
		rowIds( wrapper ),
		wrapper.find( '#setting-error-bulk_action' ).classes(),
		wrapper.find( '#setting-error-bulk_action p strong' ).text(),
		wrapper.record.navigated,
	] ).toEqual( [
		[ { method: 'POST', route: 'wp-admin/v1/privacy/requests/bulk', payload: { type: EXPORT, action: 'complete', ids: [ 7 ], query: { s: 'x' } } } ],
		[ 7 ],
		[ 'notice', 'notice-success', 'settings-error', 'is-dismissible' ],
		'1 request marked as complete.',
		[],
	] );
} );

test( 'row actions: Remove request posts the bulk Delete of the row', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'bulk_action', markup: '1 request deleted successfully.' } ], list: listData( EXPORT, { items: [] } ) } ) );
	const wrapper = await mountRequests();
	await wrapper.find( '#request-9 td.column-next_steps a' ).trigger( 'click' );
	await settle();
	expect( [ api.calls[ 0 ].payload, wrapper.find( '#the-list tr.no-items' ).text() ] ).toEqual( [ { type: EXPORT, action: 'delete', ids: [ 9 ], query: {} }, 'No items found.' ] );
} );

test( 'row actions: Retry posts the request\'s retry with the type, and shows "Confirmation request sent again successfully."', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'privacy_action_email_retry', markup: 'Confirmation request sent again successfully.' } ], list: listData( EXPORT, { items: [ row( 9, { status: 'request-pending' } ) ] } ) } ) );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items: [ row( 9, { status: 'request-failed' } ) ] } ) } ) );
	await wrapper.find( '#request-9 td.column-next_steps button' ).trigger( 'click' );
	await settle();
	expect( [ api.calls, wrapper.find( '#setting-error-privacy_action_email_retry' ).text(), cellText( wrapper, 9, 'next_steps' ) ] ).toEqual( [
		[ { method: 'POST', route: 'wp-admin/v1/privacy/requests/9/retry', payload: { type: EXPORT, query: {} } } ],
		'Confirmation request sent again successfully.Dismiss this notice.',
		'Waiting for confirmation',
	] );
} );

test( 'row actions: a notice\'s markup is inline markup, running nothing; Dismiss hides it', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'error', code: 'bulk_action', markup: 'Bad <img src=x onerror="window.__ran=1"><a href="https://example.org/">link</a>' } ], list: null } ) );
	const wrapper = await mountRequests();
	await wrapper.find( '#request-7 a.complete-request' ).trigger( 'click' );
	await settle();
	const notice = wrapper.find( '#setting-error-bulk_action' );
	const before = [ notice.classes( 'notice-error' ), notice.find( 'img' ).exists(), notice.find( 'a' ).attributes( 'href' ), window.__ran, rowIds( wrapper ) ];
	await notice.find( '.notice-dismiss' ).trigger( 'click' );
	expect( [ ...before, wrapper.find( '#setting-error-bulk_action' ).exists() ] ).toEqual( [ true, false, 'https://example.org/', undefined, [ 7, 8, 9 ], false ] );
} );

test( 'row actions: a failed answer is said in a page notice, and the list stays', async () => {
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.', { status: 500, code: 'fixture_failure' } );
	} );
	const wrapper = await mountRequests();
	await wrapper.find( '#request-7 a.complete-request' ).trigger( 'click' );
	await settle();
	expect( [ wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message, notice.scope ] ), rowIds( wrapper ) ] ).toEqual( [ [ [ 'error', 'Fixture failure.', 'page' ] ], [ 7, 8, 9 ] ] );
} );

test( 'row actions: a failed Retry is said in a page notice', async () => {
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to export personal data on this site.', { status: 403, code: 'privacy_requests_forbidden' } );
	} );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items: [ row( 9, { status: 'request-failed' } ) ] } ) } ) );
	await wrapper.find( '#request-9 td.column-next_steps button' ).trigger( 'click' );
	await settle();
	expect( wrapper.record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Sorry, you are not allowed to export personal data on this site.' ] );
} );

test( 'views and paging: search navigates with the list\'s kept fields and the term, through the router', async () => {
	const list = listData( EXPORT, { search: { shown: true, value: '', label: 'Search Requests', inputId: 'requests-search-input', keep: [ { name: 'filter-status', value: 'request-pending' } ] } } );
	const wrapper = await mountRequests( requestsData( EXPORT, { list } ) );
	await wrapper.find( '#requests-search-input' ).setValue( 'detached-r-abc' );
	await wrapper.find( '#search-submit' ).trigger( 'click' );
	await settle();
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/export-personal-data.php?filter-status=request-pending&s=detached-r-abc' ] );
} );

test( 'views and paging: the pagination links are admin addresses, the sortable headers too', async () => {
	const list = listData( EXPORT, { pagination: { total: 3, totalText: '3 items', perPage: 1, page: 1, pages: 3, pagesText: '3', links: { first: null, prev: null, next: 'export-personal-data.php?paged=2', last: 'export-personal-data.php?paged=3' } } } );
	const wrapper = await mountRequests( requestsData( EXPORT, { list } ) );
	expect( [
		wrapper.find( '.tablenav.top a.next-page' ).attributes( 'href' ),
		wrapper.find( '.tablenav.top .displaying-num' ).text(),
		wrapper.find( 'thead th#email a' ).attributes( 'href' ),
		wrapper.find( '.wp-admin-privacy-requests-list > h2.screen-reader-text' ).text(),
	] ).toEqual( [ '/wp-admin/export-personal-data.php?paged=2', '3 items', '/wp-admin/export-personal-data.php?orderby=requester&order=asc', 'Export personal data list' ] );
} );

test( 'views and paging: Screen Options are offered with the table\'s per page, saved for the screen', async () => {
	const offered = [];
	const screenOptions = { set: ( options ) => {
		offered.push( options );
		return () => {};
	} };
	const list = listData( EXPORT, { screenOptions: { tableColumns: [ { key: 'status', label: 'Status', hidden: false } ], perPage: { option: 'export_personal_data_requests_per_page', value: 20, label: 'Number of items per page:' }, viewMode: null, settingsHtml: null, legend: null } } );
	api.respondWith( async () => ( {} ) );
	await mountRequests( requestsData( EXPORT, { list } ), undefined, { screenOptions } );
	await offered.at( -1 ).onChange( 'hide-column', { key: 'status', hidden: true } );
	await settle();
	expect( [ offered.at( -1 ).pagination.option, api.calls ] ).toEqual( [
		'export_personal_data_requests_per_page',
		[ { method: 'POST', route: 'wp-admin/v1/screen-preferences/export-personal-data', payload: { columnsHidden: [ 'status' ] } } ],
	] );
} );

test( 'views and paging: new page data (a view opened) replaces the list and drops the notices', async () => {
	api.respondWith( async () => ( { notices: [ { type: 'success', code: 'bulk_action', markup: '1 request marked as complete.' } ], list: null } ) );
	const wrapper = await mountRequests();
	await wrapper.find( '#request-7 a.complete-request' ).trigger( 'click' );
	await settle();
	await wrapper.show( requestsData( EXPORT, { list: listData( EXPORT, { items: [ row( 8 ) ] } ) } ) );
	expect( [ rowIds( wrapper ), wrapper.find( '#setting-error-bulk_action' ).exists() ] ).toEqual( [ [ 8 ], false ] );
} );

test( 'two writes in quick succession: Complete on two rows shows both answers, the later one last', async () => {
	const resolvers = [];
	api.respondWith( () => new Promise( ( resolve ) => resolvers.push( resolve ) ) );
	const pending = ( id ) => row( id, { status: 'request-pending' } );
	const completed = ( id ) => row( id, { status: 'request-completed' } );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items: [ pending( 7 ), pending( 8 ) ] } ) } ) );
	const links = wrapper.findAll( 'a.complete-request' );
	await links[ 0 ].trigger( 'click' );
	await links[ 1 ].trigger( 'click' );
	await settle();
	resolvers[ 0 ]( { notices: [ { type: 'success', code: 'a', markup: 'A done' } ], list: listData( EXPORT, { items: [ completed( 7 ), pending( 8 ) ] } ) } );
	await settle();
	const first = wrapper.findAll( '.settings-error p' ).map( ( p ) => p.text() );
	resolvers[ 1 ]( { notices: [ { type: 'success', code: 'b', markup: 'B done' } ], list: listData( EXPORT, { items: [ completed( 7 ), completed( 8 ) ] } ) } );
	await settle();
	expect( [ api.calls.length, first, wrapper.findAll( '.settings-error p' ).map( ( p ) => p.text() ), wrapper.findAll( 'a.complete-request' ).length ] ).toEqual( [ 2, [ 'A done' ], [ 'B done' ], 0 ] );
} );

test( 'two writes in quick succession: a failing second write says its error', async () => {
	const settlers = [];
	api.respondWith( () => new Promise( ( resolve, reject ) => settlers.push( { resolve, reject } ) ) );
	const pending = ( id ) => row( id, { status: 'request-pending' } );
	const wrapper = await mountRequests( requestsData( EXPORT, { list: listData( EXPORT, { items: [ pending( 7 ), pending( 8 ) ] } ) } ) );
	const links = wrapper.findAll( 'a.complete-request' );
	await links[ 0 ].trigger( 'click' );
	await links[ 1 ].trigger( 'click' );
	await settle();
	settlers[ 0 ].resolve( { notices: [ { type: 'success', code: 'a', markup: 'A done' } ], list: listData( EXPORT, { items: [ row( 7, { status: 'request-completed' } ), pending( 8 ) ] } ) } );
	await settle();
	settlers[ 1 ].reject( apiError( 'Fixture failure.', { status: 500, code: 'fixture_failure' } ) );
	await settle();
	expect( wrapper.record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure.' ] ] );
} );
