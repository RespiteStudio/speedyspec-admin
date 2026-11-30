/** @jest-environment jsdom */
// The Info tab (site-health/info.js), as site-health-info.php prints it and site-health.js opens
// it: the heading, the intro and its Status link, the Copy button, the accordion of the sections
// (their counts, the spinner of Directories and Sizes, the fields, array values as lists, the size
// cells), a core section's description inert and a plugin's run, the plugin content after the
// sections, and the accordion's hash.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { DIRECTORY_SIZES, DROPINS, FIXTURE_SECTION, PATHS_SIZES, WP_CORE, host, infoData, loadContracts, mountSiteHealth } from './data.mjs';

const SIZES_ROUTE = 'wp-site-health/v1/directory-sizes';
const bodyClass = document.body.className;

beforeEach( async () => {
	api.reset();
	api.respondWith( async ( method, route ) => ( route === SIZES_ROUTE ? DIRECTORY_SIZES : {} ) );
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__detachedFixtureInfo;
	delete window.__detachedFixtureTab;
	jest.restoreAllMocks();
	resetContracts();
} );

const flat = ( found ) => found.text().replace( /\s+/g, ' ' ).trim();
const trigger = ( wrapper, id ) => wrapper.find( '#health-check-section-' + id );
const panel = ( wrapper, id ) => wrapper.find( '#health-check-accordion-block-' + id );

/** A host whose router records setAddress(), and whose page state records onAddress(). */
function routedHost( location ) {
	const record = host( location );
	record.addresses = [];
	record.provide.router.setAddress = ( url, options ) => record.addresses.push( [ url, options ] ) > 0;
	record.provide.pageState = { onAddress: ( handler ) => {
		record.addressHandler = handler;
		return () => {};
	} };
	return record;
}

test( 'page from data: the Info body, its heading, the intro with its Status link, the Copy paragraph and button, the title; no Status tab and no test run', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	const body = wrapper.find( 'div.health-check-body.health-check-debug-tab' );
	const paragraphs = body.findAll( ':scope > p' );
	const wrapperDiv = body.find( '.site-health-copy-buttons > .copy-button-wrapper' );
	expect( [
		body.classes(),
		body.find( 'h2' ).text(),
		flat( paragraphs[ 0 ] ),
		paragraphs[ 0 ].find( 'a' ).attributes( 'href' ),
		paragraphs[ 0 ].find( 'a' ).text(),
		flat( paragraphs[ 1 ] ).startsWith( 'If you want to export a handy list of all the information on this page' ),
		wrapperDiv.find( 'button' ).attributes( 'type' ),
		wrapperDiv.find( 'button' ).classes(),
		flat( wrapperDiv.find( 'button' ) ),
		wrapperDiv.find( 'span.success' ).classes(),
		wrapper.find( '.health-check-status-tab' ).exists(),
		wrapper.record.titles,
		api.calls.map( ( call ) => call.route ),
	] ).toEqual( [
		[ 'health-check-body', 'health-check-debug-tab', 'hide-if-no-js' ],
		'Site Health Info',
		'This page can show you every detail about the configuration of your WordPress website. For any improvements that could be made, see the Site Health Status page.',
		'/wp-admin/site-health.php',
		'Site Health Status',
		true,
		'button',
		[ 'button', 'copy-button' ],
		'Copy site info to clipboard',
		[ 'success', 'hidden' ],
		false,
		[ 'Site Health - Info' ],
		[ SIZES_ROUTE ],
	] );
} );

test( 'page from data: the sections in order, each a closed accordion with its title, count, icon and table', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	const accordion = wrapper.find( '.health-check-debug-tab > #health-check-debug.health-check-accordion' );
	const headings = accordion.findAll( ':scope > h3.health-check-accordion-heading' );
	expect( headings.map( ( heading ) => {
		const button = heading.find( 'button' );
		return [ button.attributes( 'id' ), button.classes(), button.attributes( 'type' ), button.attributes( 'aria-expanded' ), button.attributes( 'aria-controls' ), flat( button.find( 'span.title' ) ), button.find( 'span.icon' ).exists() ];
	} ) ).toEqual( [
		[ 'health-check-section-wp-core', [ 'health-check-accordion-trigger' ], 'button', 'false', 'health-check-accordion-block-wp-core', 'WordPress', true ],
		[ 'health-check-section-wp-paths-sizes', [ 'health-check-accordion-trigger' ], 'button', 'false', 'health-check-accordion-block-wp-paths-sizes', 'Directories and Sizes', true ],
		[ 'health-check-section-wp-dropins', [ 'health-check-accordion-trigger' ], 'button', 'false', 'health-check-accordion-block-wp-dropins', 'Drop-ins (1)', true ],
	] );
	expect( [ trigger( wrapper, 'wp-paths-sizes' ).find( 'span.health-check-wp-paths-sizes.spinner' ).exists(), trigger( wrapper, 'wp-core' ).find( '.spinner' ).exists() ] ).toEqual( [ true, false ] );
	const core = panel( wrapper, 'wp-core' );
	expect( [
		core.classes(),
		core.attributes( 'hidden' ) !== undefined,
		core.find( 'table' ).classes(),
		core.findAll( 'tbody tr' ).map( ( row ) => [ row.find( 'th' ).attributes( 'scope' ), row.find( 'th' ).text(), row.find( 'td' ).text(), row.find( 'td' ).attributes( 'class' ) ] ),
		panel( wrapper, 'wp-paths-sizes' ).findAll( 'td' ).map( ( td ) => td.attributes( 'class' ) ?? null ),
	] ).toEqual( [
		[ 'health-check-accordion-panel' ],
		true,
		[ 'widefat', 'striped', 'health-check-table' ],
		[ [ 'row', 'Version', '7.0', undefined ], [ 'row', 'Site Language', 'en_US', undefined ] ],
		[ null, 'wordpress_size', 'uploads_size', 'database_size', 'total_size' ],
	] );
} );

test( 'page from data: a trigger opens and closes its panel (aria-expanded, hidden)', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	await trigger( wrapper, 'wp-core' ).trigger( 'click' );
	expect( [ trigger( wrapper, 'wp-core' ).attributes( 'aria-expanded' ), panel( wrapper, 'wp-core' ).attributes( 'hidden' ) ] ).toEqual( [ 'true', undefined ] );
	await trigger( wrapper, 'wp-core' ).trigger( 'click' );
	expect( [ trigger( wrapper, 'wp-core' ).attributes( 'aria-expanded' ), panel( wrapper, 'wp-core' ).attributes( 'hidden' ) !== undefined ] ).toEqual( [ 'false', true ] );
} );

test( 'page from data: values are text; a section without a count or description has neither', async () => {
	const wrapper = await mountSiteHealth( infoData( {}, { sections: [ { ...WP_CORE, label: 'A <b>b</b>', fields: [ { id: 'x', label: '<i>L</i>', value: '<img src=x onerror="window.__ran=1">', size: false } ] } ], sizes: false } ) );
	expect( [ flat( trigger( wrapper, 'wp-core' ).find( '.title' ) ), panel( wrapper, 'wp-core' ).find( 'th' ).text(), panel( wrapper, 'wp-core' ).find( 'td' ).text(), panel( wrapper, 'wp-core' ).find( 'img' ).exists(), panel( wrapper, 'wp-core' ).find( 'p' ).exists(), window.__ran ] ).toEqual( [
		'A <b>b</b>', '<i>L</i>', '<img src=x onerror="window.__ran=1">', false, false, undefined,
	] );
} );

test( 'page from data: a core section\'s description is inert, its markup kept', async () => {
	const wrapper = await mountSiteHealth( infoData() );
	const description = panel( wrapper, 'wp-dropins' ).find( 'p' );
	expect( [ flat( description ), description.find( 'code' ).text(), panel( wrapper, 'wp-dropins' ).find( 'img[onerror]' ).exists(), panel( wrapper, 'wp-dropins' ).find( 'script' ).exists(), window.__ran ] ).toEqual( [
		'Drop-ins are single files, found in the /var/www/src/wp-content directory.', '/var/www/src/wp-content', false, false, undefined,
	] );
	expect( DROPINS.core ).toBe( true );
} );

test( 'plugin section: its fields, an array value as a list of "name: value", its description\'s script run; the Info tab\'s plugin content after the sections, its script run', async () => {
	const wrapper = await mountSiteHealth( infoData( { tabHtml: '<div class="detached-fixture-tab">Fixture tab debug</div><script>window.__detachedFixtureTab = "debug";</script>' }, { sections: [ WP_CORE, FIXTURE_SECTION ], sizes: false } ) );
	const fixture = panel( wrapper, 'detached-fixture' );
	expect( [
		flat( trigger( wrapper, 'detached-fixture' ).find( '.title' ) ),
		// As the browser parses classic's `<p>%s</p>` around a description that has its own paragraph.
		fixture.findAll( 'p' ).map( flat ).filter( Boolean ),
		window.__detachedFixtureInfo,
		fixture.findAll( 'tbody tr' ).map( ( row ) => [ row.find( 'th' ).text(), row.find( 'td > ul' ).exists() ? row.findAll( 'td > ul > li' ).map( ( li ) => li.text() ) : row.find( 'td' ).text() ] ),
		window.__detachedFixtureTab,
		wrapper.find( '.health-check-debug-tab' ).element.compareDocumentPosition( wrapper.find( '.detached-fixture-tab' ).element ) & Node.DOCUMENT_POSITION_FOLLOWING,
	] ).toEqual( [
		'Fixture section',
		[ 'Fixture section' ],
		1,
		[ [ 'Fixture string', 'Fixture value' ], [ 'Fixture array', [ 'first: One', 'second: Two' ] ], [ 'Fixture private', 'Fixture secret value' ] ],
		'debug',
		Node.DOCUMENT_POSITION_FOLLOWING,
	] );
} );

test( 'plugin content in classic\'s order: what printed before core\'s callback, the Info body, then what printed after it; each script run', async () => {
	const wrapper = await mountSiteHealth( infoData( {
		tabHtmlBefore: '<div class="acme-before">Before</div><script>window.__detachedFixtureInfo = "before";</script>',
		tabHtml: '<div class="acme-after">After</div><script>window.__detachedFixtureTab = "after";</script>',
	}, { sections: [ WP_CORE ], sizes: false } ) );
	const order = [ '.acme-before', '.health-check-debug-tab', '.acme-after' ].map( ( selector ) => wrapper.find( selector ).element );
	expect( [
		Boolean( order[ 0 ].compareDocumentPosition( order[ 1 ] ) & Node.DOCUMENT_POSITION_FOLLOWING ),
		Boolean( order[ 1 ].compareDocumentPosition( order[ 2 ] ) & Node.DOCUMENT_POSITION_FOLLOWING ),
		window.__detachedFixtureInfo,
		window.__detachedFixtureTab,
	] ).toEqual( [ true, true, 'before', 'after' ] );
} );

test( 'tabHtmlBefore shows only on the Info tab', async () => {
	const wrapper = await mountSiteHealth( infoData( { info: null, tab: 'acme', tabHtmlBefore: '<div class="acme-before">Before</div>', tabHtml: '<div class="acme-after">After</div>' } ) );
	expect( [ wrapper.find( '.acme-before' ).exists(), wrapper.find( '.acme-after' ).exists() ] ).toEqual( [ false, true ] );
} );

test( 'hash: a click writes #health-check-section-<id> through router.setAddress() (hash, no data read); closing writes it too', async () => {
	const record = routedHost( { origin: 'http://localhost', pathname: '/wp-admin/site-health.php', search: '?tab=debug', hash: '' } );
	const wrapper = await mountSiteHealth( infoData(), record );
	const reads = api.calls.length;
	await trigger( wrapper, 'wp-core' ).trigger( 'click' );
	await trigger( wrapper, 'wp-core' ).trigger( 'click' );
	expect( record.addresses ).toEqual( [
		[ '/wp-admin/site-health.php?tab=debug#health-check-section-wp-core', { hash: true } ],
		[ '/wp-admin/site-health.php?tab=debug#health-check-section-wp-core', { hash: true } ],
	] );
	expect( api.calls.length ).toBe( reads );
	// Back and Forward between those entries keep the page: it opts in.
	expect( typeof record.addressHandler ).toBe( 'function' );
	record.addressHandler( '/wp-admin/site-health.php?tab=debug' );
	expect( wrapper.find( '.health-check-debug-tab' ).exists() ).toBe( true );
} );

test( 'hash: a load with #health-check-section-<id> opens that section; another hash opens none', async () => {
	const opened = await mountSiteHealth( infoData(), routedHost( { origin: 'http://localhost', pathname: '/wp-admin/site-health.php', search: '?tab=debug', hash: '#health-check-section-wp-dropins' } ) );
	expect( [ trigger( opened, 'wp-dropins' ).attributes( 'aria-expanded' ), panel( opened, 'wp-dropins' ).attributes( 'hidden' ), trigger( opened, 'wp-core' ).attributes( 'aria-expanded' ) ] ).toEqual( [ 'true', undefined, 'false' ] );
	opened.unmount();
	const none = await mountSiteHealth( infoData(), routedHost( { origin: 'http://localhost', pathname: '/wp-admin/site-health.php', search: '?tab=debug', hash: '#health-check-accordion-block-wp-core' } ) );
	expect( none.findAll( '.health-check-accordion-trigger[aria-expanded="true"]' ).length ).toBe( 0 );
	expect( PATHS_SIZES.id ).toBe( 'wp-paths-sizes' );
} );
