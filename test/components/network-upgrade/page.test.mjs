/** @jest-environment jsdom */
// Upgrade Network (core/network-upgrade), as wp-admin/network/upgrade.php shows it (:47-113):
// "Database Update Required" and its message only when WordPress says the network needs it, the
// patience text, the Upgrade Network button, then what plugins print on wpmu_upgrade_page; the
// refusal, the failed data, the title and the body class.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { host, loadContracts, mountUpgrade, settle, upgradeData } from './data.mjs';

const bodyClass = document.body.className;
const paragraphs = ( wrapper ) => wrapper.findAll( '.wp-admin-network-upgrade > p' ).map( ( p ) => p.text() );

beforeEach( async () => {
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__ranUpgrade;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: Database Update Required and its message when needsUpdate, the patience text, Upgrade Network; the title and body class; nothing is posted', async () => {
	const record = host();
	const wrapper = await mountUpgrade( upgradeData( { needsUpdate: true } ), record );
	const page = wrapper.find( '.wp-admin-network-upgrade' );
	expect( page.find( 'h2' ).text() ).toBe( 'Database Update Required' );
	expect( page.find( 'h1' ).exists() ).toBe( false );
	expect( paragraphs( wrapper ) ).toEqual( [
		'WordPress has been updated! Next and final step is to individually upgrade the sites in your network.',
		'The database update process may take a little while, so please be patient.',
		'Upgrade Network',
	] );
	const button = page.find( 'p > button' );
	expect( [ button.attributes( 'type' ), button.classes().join( ' ' ), button.text() ] ).toEqual( [ 'button', 'button button-primary', 'Upgrade Network' ] );
	expect( record.titles ).toEqual( [ 'Upgrade Network' ] );
	expect( document.body.classList.contains( 'upgrade-php' ) ).toBe( true );
	expect( api.calls ).toEqual( [] );
} );

test( 'page from data: with the database current, no Database Update Required; the texts and labels are text', async () => {
	const current = await mountUpgrade( upgradeData() );
	expect( current.find( 'h2' ).exists() ).toBe( false );
	expect( paragraphs( current ) ).toEqual( [ 'The database update process may take a little while, so please be patient.', 'Upgrade Network' ] );

	const evil = '<img src=x onerror="window.__ranUpgrade=1"> {{ 7 * 7 }}';
	const marked = await mountUpgrade( upgradeData( { needsUpdate: true, texts: { heading: evil, updateHeading: evil, updateMessage: evil, patience: evil }, labels: { upgrade: evil, done: evil, next: evil } } ) );
	expect( marked.find( 'h2' ).text() ).toBe( evil );
	expect( paragraphs( marked ) ).toEqual( [ evil, evil, evil ] );
	expect( marked.find( 'img' ).exists() ).toBe( false );
	expect( window.__ranUpgrade ).toBeUndefined();
} );

test( 'page from data: the refusal shows the classic message instead of the page; failed data says so', async () => {
	const refused = await mountUpgrade( { context: 'network', refusal: { status: 403, heading: null, message: 'Sorry, you are not allowed to access this page.' }, title: 'Upgrade Network' } );
	expect( refused.find( '.wp-admin-network-upgrade-error p' ).text() ).toBe( 'Sorry, you are not allowed to access this page.' );
	expect( refused.find( 'button' ).exists() ).toBe( false );
	const failed = await mountUpgrade( { failed: true } );
	expect( failed.find( '.wp-admin-network-upgrade-failed' ).text() ).toBe( 'An error occurred while processing your request. Please try again later.' );
	expect( failed.find( 'button' ).exists() ).toBe( false );
} );

test( 'plugin output: wpmu_upgrade_page output through LegacyHtml after the button, its script run; gone once the upgrade runs', async () => {
	const html = '<p class="detached-fixture-upgrade">Fixture upgrade<script>window.__ranUpgrade = 1;</script></p>';
	api.respondWith( async () => ( { sites: [], next: null, done: true } ) );
	const wrapper = await mountUpgrade( upgradeData( { pluginHtml: html } ) );
	await settle();
	const page = wrapper.find( '.wp-admin-network-upgrade' ).element;
	const legacy = page.querySelector( '.wp-admin-legacy-html' );
	expect( legacy.querySelector( 'p.detached-fixture-upgrade' ).firstChild.textContent ).toBe( 'Fixture upgrade' );
	expect( window.__ranUpgrade ).toBe( 1 );
	const button = page.querySelector( 'button.button-primary' );
	expect( button.compareDocumentPosition( legacy ) & Node.DOCUMENT_POSITION_FOLLOWING ).toBeTruthy();

	await wrapper.find( 'button.button-primary' ).trigger( 'click' );
	await settle( 20 );
	expect( wrapper.find( '.wp-admin-legacy-html' ).exists() ).toBe( false );
	expect( wrapper.find( '.wp-admin-network-upgrade-done' ).text() ).toBe( 'All done!' );
} );
