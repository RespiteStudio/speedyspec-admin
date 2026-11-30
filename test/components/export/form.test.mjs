/** @jest-environment jsdom */
// Export (core/export) as WordPress's data describes it (wp-admin/export.php): the intro, the
// form#export-filters with the `content` choices and the three filter lists, each with classic's
// ids and names, the filters of the checked choice only (export_add_js()), the options WordPress
// gives, what `export_filters` printed inside the form (plugin output, its scripts run), the
// download's target, the frame's title and the body class, and a failed read.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { shallowRef } from 'vue';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/export.js';
import { CHOICES, STATUSES, choose, exportData, host, loadContracts, mountExport, options, radio, settle, shown, submitted } from './data.mjs';

const bodyClass = document.body.className;
const FILTER_LISTS = [ 'post-filters', 'page-filters', 'attachment-filters' ];
const visible = ( wrapper ) => FILTER_LISTS.filter( ( id ) => shown( wrapper, id ) );

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__detachedFixtureExport;
	resetContracts();
} );

test( 'the contract: a page, two segments, 1.0.0, data and page', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ), contract.emits ?? [] ] ).toEqual( [ 'core/export', '1.0.0', true, [ 'data', 'page' ], [] ] );
} );

test( 'page from data: the three paragraphs and Choose what to export', async () => {
	const wrapper = await mountExport();
	expect( [ wrapper.findAll( '.wp-admin-export > p' ).map( ( p ) => p.text() ), wrapper.find( '.wp-admin-export > h2' ).text() ] ).toEqual( [
		[
			'When you click the button below WordPress will create an XML file for you to save to your computer.',
			'This format, which is called WordPress eXtended RSS or WXR, will contain your posts, pages, comments, custom fields, categories, and tags.',
			'Once you’ve saved the download file, you can use the Import function in another WordPress installation to import the content from this site.',
		],
		'Choose what to export',
	] );
} );

test( 'page from data: the form is a GET to export.php of the admin, into the hidden download frame', async () => {
	const wrapper = await mountExport();
	const form = wrapper.find( 'form#export-filters' );
	expect( [ form.attributes( 'method' ), form.attributes( 'action' ), form.attributes( 'target' ), wrapper.find( 'iframe[name="detached-export-download"]' ).attributes( 'hidden' ) ] ).toEqual( [ 'get', 'http://localhost/wp-admin/export.php', 'detached-export-download', '' ] );
} );

test( 'page from data: on a site of a network, the action is that site\'s export.php', async () => {
	const record = host();
	record.provide.pageLocation = { origin: 'http://localhost', pathname: '/sites/3/wp-admin/export.php', search: '' };
	const wrapper = await mountExport( exportData(), record );
	expect( wrapper.find( 'form#export-filters' ).attributes( 'action' ) ).toBe( 'http://localhost/sites/3/wp-admin/export.php' );
} );

test( 'page from data: the fieldset\'s hidden legend, then the hidden download field', async () => {
	const wrapper = await mountExport();
	const fieldset = wrapper.find( 'form#export-filters > fieldset' );
	const hidden = fieldset.find( 'input[type="hidden"]' );
	expect( [ fieldset.find( 'legend.screen-reader-text' ).text(), hidden.attributes( 'name' ), hidden.attributes( 'value' ) ] ).toEqual( [ 'Content to export', 'download', 'true' ] );
} );

test( 'page from data: the choices in WordPress\'s order, All content checked and described', async () => {
	const wrapper = await mountExport();
	const radios = wrapper.findAll( 'input[type="radio"][name="content"]' );
	expect( [
		radios.map( ( input ) => [ input.attributes( 'value' ), input.element.closest( 'label' ).textContent.trim() ] ),
		radio( wrapper, 'all' ).element.checked,
		radio( wrapper, 'all' ).attributes( 'aria-describedby' ),
		wrapper.find( 'p.description#all-content-desc' ).text(),
	] ).toEqual( [
		CHOICES.map( ( choice ) => [ choice.value, choice.label ] ),
		true,
		'all-content-desc',
		'This will contain all of your posts, pages, comments, custom fields, terms, navigation menus, and custom posts.',
	] );
} );

test( 'page from data: every filter list is hidden while All content is checked', async () => {
	const wrapper = await mountExport();
	expect( [ FILTER_LISTS.map( ( id ) => wrapper.find( 'ul#' + id + '.export-filters' ).exists() ), visible( wrapper ) ] ).toEqual( [ [ true, true, true ], [] ] );
} );

test( 'page from data: the submit button Download Export File', async () => {
	const wrapper = await mountExport();
	const submit = wrapper.find( 'form#export-filters p.submit input#submit' );
	expect( [ submit.attributes( 'type' ), submit.attributes( 'name' ), submit.attributes( 'value' ), submit.classes() ] ).toEqual( [ 'submit', 'submit', 'Download Export File', [ 'button', 'button-primary' ] ] );
} );

test( 'page from data: the frame title and the body class while shown', async () => {
	const wrapper = await mountExport();
	expect( [ document.body.classList.contains( 'export-php' ), wrapper.record.titles ] ).toEqual( [ true, [ 'Export' ] ] );
} );

test( 'page from data: the body class goes when the page goes', async () => {
	const wrapper = await mountExport();
	wrapper.unmount();
	expect( document.body.classList.contains( 'export-php' ) ).toBe( false );
} );

test( 'page from data: a failed read says so, and shows no form', async () => {
	const wrapper = await mountExport( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-export-failed' ).text(), wrapper.find( 'form' ).exists() ] ).toEqual( [ 'The Export page could not be loaded.', false ] );
} );

test( 'filters follow the choice: Posts shows only the post filters', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'posts' );
	expect( visible( wrapper ) ).toEqual( [ 'post-filters' ] );
} );

test( 'filters follow the choice: Pages shows only the page filters', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'posts' );
	await choose( wrapper, 'pages' );
	expect( visible( wrapper ) ).toEqual( [ 'page-filters' ] );
} );

test( 'filters follow the choice: Media shows only its dates', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'attachment' );
	expect( visible( wrapper ) ).toEqual( [ 'attachment-filters' ] );
} );

test( 'filters follow the choice: a post type of its own, and All content again, show none', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'posts' );
	await choose( wrapper, 'detached_book' );
	const afterType = visible( wrapper );
	await choose( wrapper, 'pages' );
	await choose( wrapper, 'all' );
	expect( [ afterType, visible( wrapper ) ] ).toEqual( [ [], [] ] );
} );

test( 'filters follow the choice: each list follows its choice\'s paragraph, as classic', async () => {
	const wrapper = await mountExport();
	const after = ( id ) => wrapper.find( '#' + id ).element.previousElementSibling.querySelector( 'input[name="content"]' )?.value;
	expect( FILTER_LISTS.map( after ) ).toEqual( [ 'posts', 'pages', 'attachment' ] );
} );

test( 'filters follow the choice: every field stays in the form while hidden', async () => {
	const wrapper = await mountExport();
	const names = [ ...wrapper.find( 'form#export-filters' ).element.elements ].map( ( element ) => element.name ).filter( ( name ) => name && name !== 'content' );
	expect( names ).toEqual( [ 'download', 'cat', 'post_author', 'post_start_date', 'post_end_date', 'post_status', 'page_author', 'page_start_date', 'page_end_date', 'page_status', 'attachment_start_date', 'attachment_end_date', 'submit' ] );
} );

test( 'options: Categories, with classic\'s name, id and class', async () => {
	const wrapper = await mountExport();
	const select = wrapper.find( '#post-filters select[name="cat"]' );
	expect( [ select.attributes( 'id' ), select.attributes( 'class' ), options( wrapper, 'cat' ), select.element.closest( 'label' ).querySelector( '.label-responsive' ).textContent ] ).toEqual( [
		'cat',
		'postform',
		[ [ '0', 'All' ], [ '1', 'Uncategorized' ], [ '7', 'Marked category' ] ],
		'Categories:',
	] );
} );

test( 'options: Authors of posts and of pages, without an id (wp_dropdown_users() with multi)', async () => {
	const wrapper = await mountExport();
	expect( [ wrapper.find( 'select[name="post_author"]' ).attributes( 'id' ), wrapper.find( 'select[name="page_author"]' ).attributes( 'id' ), options( wrapper, 'post_author' ), options( wrapper, 'page_author' ) ] ).toEqual( [
		undefined,
		undefined,
		[ [ '0', 'All' ], [ '1', 'admin (admin)' ], [ '5', 'Marked Author (marked)' ] ],
		[ [ '0', 'All' ], [ '1', 'admin (admin)' ] ],
	] );
} );

test( 'options: an author list without options prints no select, as wp_dropdown_users() prints none', async () => {
	const wrapper = await mountExport( exportData( { authors: { posts: [], pages: [ { value: '0', label: 'All' } ] } } ) );
	expect( [ wrapper.find( 'select[name="post_author"]' ).exists(), wrapper.find( '#post-filters .label-responsive' ).exists() ] ).toEqual( [ false, true ] );
} );

test( 'options: Start and End date of each list, "— Select —" (0) first, then WordPress\'s months', async () => {
	const wrapper = await mountExport();
	const SELECT = [ '0', '— Select —' ];
	expect( [ 'post_start_date', 'post_end_date', 'page_start_date', 'page_end_date', 'attachment_start_date', 'attachment_end_date' ].map( ( name ) => [ wrapper.find( `select[name="${ name }"]` ).attributes( 'id' ), options( wrapper, name ) ] ) ).toEqual( [
		[ 'post-start-date', [ SELECT, [ '2026-11', 'November 2026' ], [ '2025-03', 'March 2025' ] ] ],
		[ 'post-end-date', [ SELECT, [ '2026-11', 'November 2026' ], [ '2025-03', 'March 2025' ] ] ],
		[ 'page-start-date', [ SELECT, [ '2026-10', 'October 2026' ] ] ],
		[ 'page-end-date', [ SELECT, [ '2026-10', 'October 2026' ] ] ],
		[ 'attachment-start-date', [ SELECT, [ '2026-09', 'September 2026' ] ] ],
		[ 'attachment-end-date', [ SELECT, [ '2026-09', 'September 2026' ] ] ],
	] );
} );

test( 'options: the date range\'s hidden legend and labels', async () => {
	const wrapper = await mountExport();
	const range = wrapper.find( '#post-filters fieldset' );
	expect( [ range.find( 'legend.screen-reader-text' ).text(), range.findAll( 'label.label-responsive' ).map( ( label ) => [ label.attributes( 'for' ), label.text() ] ) ] ).toEqual( [
		'Date range:',
		[ [ 'post-start-date', 'Start date:' ], [ 'post-end-date', 'End date:' ] ],
	] );
} );

test( 'options: Status of posts and of pages', async () => {
	const wrapper = await mountExport();
	const expected = STATUSES.map( ( status ) => [ status.value, status.label ] );
	expect( [ wrapper.find( 'select[name="post_status"]' ).attributes( 'id' ), wrapper.find( 'select[name="page_status"]' ).attributes( 'id' ), options( wrapper, 'post_status' ), options( wrapper, 'page_status' ) ] ).toEqual( [ 'post-status', 'page-status', expected, expected ] );
} );

test( 'options: labels are text, their markup running nothing', async () => {
	const wrapper = await mountExport( exportData( { categories: [ { value: '0', label: 'All' }, { value: '9', label: '<img src=x onerror="window.__ran=1">' } ] } ) );
	expect( [ options( wrapper, 'cat' )[ 1 ], wrapper.find( 'select[name="cat"] img' ).exists(), window.__ran ] ).toEqual( [ [ '9', '<img src=x onerror="window.__ran=1">' ], false, undefined ] );
} );

const FIELD = '<p><label><input type="checkbox" name="detached_fixture_export" value="1"> Fixture export field</label></p><script>window.__detachedFixtureExport = true;</script>';

test( 'plugin fields submitted: what export_filters printed shows inside the form, before the submit button, and its script runs', async () => {
	const wrapper = await mountExport( exportData( { filtersHtml: FIELD } ) );
	const form = wrapper.find( 'form#export-filters' ).element;
	const field = form.querySelector( 'input[name="detached_fixture_export"]' );
	expect( [ Boolean( field ), Boolean( field && ( field.compareDocumentPosition( form.querySelector( '#submit' ) ) & Node.DOCUMENT_POSITION_FOLLOWING ) ), Boolean( field?.closest( 'fieldset' ) ), window.__detachedFixtureExport ] ).toEqual( [ true, true, false, true ] );
} );

test( 'plugin fields submitted: checking the plugin\'s field adds it to the query, after the filters', async () => {
	const wrapper = await mountExport( exportData( { filtersHtml: FIELD } ) );
	wrapper.find( 'input[name="detached_fixture_export"]' ).element.checked = true;
	expect( new URLSearchParams( submitted( wrapper ) ).get( 'detached_fixture_export' ) ).toBe( '1' );
} );

test( 'a new visit starts from All content and the defaults again', async () => {
	const data = shallowRef( exportData() );
	const wrapper = await mountExport( data );
	await choose( wrapper, 'posts' );
	await wrapper.find( 'select[name="cat"]' ).setValue( '7' );
	data.value = exportData();
	await settle();
	expect( [ radio( wrapper, 'all' ).element.checked, wrapper.find( 'select[name="cat"]' ).element.value, visible( wrapper ) ] ).toEqual( [ true, '0', [] ] );
} );
