/** @jest-environment jsdom */
// What the Export form submits (export/query.js): the classic form's query, in its document order
// (wp-admin/export.php:186-339): the hidden `download`, then each choice's radio (the checked one
// is `content`) followed by its filter list, whose fields are all submitted, the hidden ones too
// (export_add_js() only hides them), then what `export_filters` printed, then the submit button.
// The native form submits the same query.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { FILTER_FIELDS, defaultFields, exportQuery } from '../../../site/components/core/export/query.js';
import { CHOICES, choose, classicQuery, exportData, loadContracts, mountExport, submitted } from './data.mjs';

const HIDDEN = { download: 'true' };
const SUBMIT = 'Download Export File';
const query = ( content, fields = {}, extra = [] ) => exportQuery( { hidden: HIDDEN, choices: CHOICES, content, fields: { ...defaultFields( exportData() ), ...fields }, extra, submit: SUBMIT } ).toString();

beforeEach( async () => {
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	resetContracts();
} );

test( 'the filter fields, in the classic form\'s order', () => {
	expect( FILTER_FIELDS ).toEqual( [ 'cat', 'post_author', 'post_start_date', 'post_end_date', 'post_status', 'page_author', 'page_start_date', 'page_end_date', 'page_status', 'attachment_start_date', 'attachment_end_date' ] );
} );

test( 'defaultFields: each select\'s first option, as a select without a selected option submits', () => {
	expect( defaultFields( exportData( { categories: [ { value: '3', label: 'First' } ] } ) ) ).toEqual( {
		cat: '3',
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
	} );
} );

test( 'defaultFields: an author list without options has no field (wp_dropdown_users() prints no select)', () => {
	expect( defaultFields( exportData( { authors: { posts: [], pages: [ { value: '0', label: 'All' } ] } } ) ).post_author ).toBeNull();
} );

test( 'each choice: All submits every filter field at its default', () => {
	expect( query( 'all' ) ).toBe( classicQuery( 'all' ) );
} );

test( 'each choice: Posts with a category, an author, a month range and a status', () => {
	expect( query( 'posts', { cat: '7', post_author: '5', post_start_date: '2025-03', post_end_date: '2026-11', post_status: 'draft' } ) ).toBe( classicQuery( 'posts', { cat: '7', post_author: '5', post_start_date: '2025-03', post_end_date: '2026-11', post_status: 'draft' } ) );
} );

test( 'each choice: Pages by status keeps the hidden post and media fields', () => {
	expect( query( 'pages', { page_status: 'private', post_status: 'draft' } ) ).toBe( classicQuery( 'pages', { page_status: 'private', post_status: 'draft' } ) );
} );

test( 'each choice: Media by month', () => {
	expect( query( 'attachment', { attachment_start_date: '2026-09', attachment_end_date: '2026-09' } ) ).toBe( classicQuery( 'attachment', { attachment_start_date: '2026-09', attachment_end_date: '2026-09' } ) );
} );

test( 'each choice: the checked choice\'s content comes after the filter lists before it, as its radio does', () => {
	expect( [ ...new URLSearchParams( query( 'attachment' ) ).keys() ].slice( 0, 12 ) ).toEqual( [ 'download', 'cat', 'post_author', 'post_start_date', 'post_end_date', 'post_status', 'page_author', 'page_start_date', 'page_end_date', 'page_status', 'content', 'attachment_start_date' ] );
} );

test( 'each choice: a filter list whose choice WordPress does not give is not in the form', () => {
	expect( [ ...exportQuery( { hidden: HIDDEN, choices: CHOICES.filter( ( choice ) => choice.value !== 'pages' ), content: 'all', fields: defaultFields( exportData() ) } ).keys() ].filter( ( name ) => name.startsWith( 'page_' ) ) ).toEqual( [] );
} );

test( 'each choice: a post type of its own', () => {
	expect( query( 'detached_book' ) ).toBe( classicQuery( 'detached_book' ) );
} );

test( 'each choice: a field the form does not print (null) is not submitted', () => {
	expect( new URLSearchParams( query( 'all', { post_author: null } ) ).has( 'post_author' ) ).toBe( false );
} );

test( 'each choice: a plugin\'s fields go after the filters and before the submit button', () => {
	expect( query( 'posts', {}, [ { name: 'detached_fixture_export', value: '1' } ] ) ).toBe( classicQuery( 'posts', {}, [ [ 'detached_fixture_export', '1' ] ] ) );
} );

test( 'each choice: without a submitter, no submit field', () => {
	expect( exportQuery( { hidden: HIDDEN, choices: CHOICES, content: 'all', fields: defaultFields( exportData() ) } ).has( 'submit' ) ).toBe( false );
} );

test( 'the classic form\'s query for each choice: All, as the native form submits it', async () => {
	const wrapper = await mountExport();
	expect( submitted( wrapper ) ).toBe( classicQuery( 'all' ) );
} );

test( 'the classic form\'s query for each choice: Posts with filters, as the native form submits it', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'posts' );
	await wrapper.find( 'select[name="cat"]' ).setValue( '7' );
	await wrapper.find( 'select[name="post_author"]' ).setValue( '5' );
	await wrapper.find( 'select[name="post_start_date"]' ).setValue( '2025-03' );
	await wrapper.find( 'select[name="post_end_date"]' ).setValue( '2026-11' );
	await wrapper.find( 'select[name="post_status"]' ).setValue( 'publish' );
	expect( submitted( wrapper ) ).toBe( classicQuery( 'posts', { cat: '7', post_author: '5', post_start_date: '2025-03', post_end_date: '2026-11', post_status: 'publish' } ) );
} );

test( 'the classic form\'s query for each choice: Pages, a post filter set before still submitted', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'posts' );
	await wrapper.find( 'select[name="post_status"]' ).setValue( 'draft' );
	await choose( wrapper, 'pages' );
	await wrapper.find( 'select[name="page_author"]' ).setValue( '1' );
	await wrapper.find( 'select[name="page_status"]' ).setValue( 'private' );
	expect( submitted( wrapper ) ).toBe( classicQuery( 'pages', { post_status: 'draft', page_author: '1', page_status: 'private' } ) );
} );

test( 'the classic form\'s query for each choice: Media, as the native form submits it', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'attachment' );
	await wrapper.find( 'select[name="attachment_start_date"]' ).setValue( '2026-09' );
	expect( submitted( wrapper ) ).toBe( classicQuery( 'attachment', { attachment_start_date: '2026-09' } ) );
} );

test( 'the classic form\'s query for each choice: a post type of its own, as the native form submits it', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'detached_book' );
	expect( submitted( wrapper ) ).toBe( classicQuery( 'detached_book' ) );
} );

test( 'the classic form\'s query for each choice: the native form equals exportQuery() of the page\'s fields', async () => {
	const wrapper = await mountExport();
	await choose( wrapper, 'pages' );
	await wrapper.find( 'select[name="page_start_date"]' ).setValue( '2026-10' );
	expect( submitted( wrapper ) ).toBe( query( 'pages', { page_start_date: '2026-10' } ) );
} );
