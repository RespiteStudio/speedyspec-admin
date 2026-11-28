/** @jest-environment jsdom */
// Import (core/import) as WordPress's data describes it (wp-admin/import.php): the intro, the
// invalid importer's error, `table.widefat.importers.striped` of `tr.importer-item` rows with their
// action and Details, the directory sentence, what `import_filters` printed, the built-in list
// when the importers API cannot be read, and names and descriptions that run nothing.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import contract from '../../../site/contracts/core/import.js';
import { importerName } from '../../../site/components/core/import/rows.js';
import { BUILT_IN, activateRow, importData, installRow, loadContracts, mountImport, rowAt, runRow, textRow } from './data.mjs';

const bodyClass = document.body.className;
const stopNavigation = ( event ) => event.preventDefault();
const INTRO = 'If you have posts or comments in another system, WordPress can import those into this site. To get started, choose a system to import from below:';

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	delete window.__ran;
	delete window.__detachedFixtureImportFilters;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'the contract: a page, two segments, 1.0.0, data and page, emits saved', () => {
	expect( [ contract.id, contract.version, contract.page, Object.keys( contract.props ), contract.emits ] ).toEqual( [ 'core/import', '1.0.0', true, [ 'data', 'page' ], [ 'saved' ] ] );
} );

test( 'page from data: the intro, the table of rows in the data\'s order, the directory sentence, the title and the body class', async () => {
	const wrapper = await mountImport();
	const table = wrapper.find( '.wp-admin-import table.widefat.importers.striped' );
	expect( [
		wrapper.find( '.wp-admin-import > p' ).text(),
		table.findAll( 'tr.importer-item td.import-system span.importer-title' ).map( ( title ) => title.text() ),
		table.findAll( 'tr.importer-item td.desc span.importer-desc' ).map( ( desc ) => desc.text() )[ 0 ],
		wrapper.find( '.wp-admin-import > p.import-directory a' ).attributes( 'href' ),
		wrapper.find( '.wp-admin-import > p.import-directory' ).text(),
		document.body.classList.contains( 'import-php' ),
		wrapper.record.titles,
	] ).toEqual( [
		INTRO,
		[ 'Detached', 'Fixture Importer', 'Movable Type and TypePad', 'WordPress' ],
		'Import posts from the fixture.',
		'plugin-install.php?tab=search&type=tag&s=importer',
		'If the importer you need is not listed, search the plugin directory to see if an importer is available.',
		true,
		[ 'Import' ],
	] );
} );

test( 'page from data: without install_plugins there is no directory sentence', async () => {
	const wrapper = await mountImport( importData( { directoryLink: null } ) );
	expect( wrapper.find( '.import-directory' ).exists() ).toBe( false );
} );

test( 'page from data: the body class goes when the page goes', async () => {
	const wrapper = await mountImport();
	wrapper.unmount();
	expect( document.body.classList.contains( 'import-php' ) ).toBe( false );
} );

test( 'actions: Run Importer of a registered importer links to its screen, with its label', async () => {
	const wrapper = await mountImport( importData( { importers: [ runRow() ] } ) );
	const link = rowAt( wrapper, 0 ).find( 'span.importer-action a' );
	expect( [ link.text(), link.attributes( 'href' ), link.attributes( 'aria-label' ), rowAt( wrapper, 0 ).find( '.open-plugin-details-modal' ).exists() ] ).toEqual( [ 'Run Importer', '/wp-admin/admin.php?import=detached-fixture', 'Run Fixture Importer', false ] );
} );

test( 'actions: Run Importer of an installed importer, with its label', async () => {
	const wrapper = await mountImport( importData( { importers: [ activateRow() ] } ) );
	const link = rowAt( wrapper, 0 ).find( 'span.importer-action a' );
	expect( [ link.text(), link.attributes( 'aria-label' ), link.classes(), rowAt( wrapper, 0 ).findAll( 'span.importer-action a' ).length ] ).toEqual( [ 'Run Importer', 'Run Detached', [ 'activate-now' ], 1 ] );
} );

test( 'actions: Install Now and Details of an importer not installed, as classic marks them', async () => {
	const wrapper = await mountImport( importData( { importers: [ installRow() ] } ) );
	const [ install, details ] = rowAt( wrapper, 0 ).findAll( 'span.importer-action a' );
	expect( [
		install.text(), install.classes(), install.attributes( 'data-slug' ), install.attributes( 'data-name' ), install.attributes( 'aria-label' ),
		details.text(), details.classes(), details.attributes( 'aria-label' ), details.attributes( 'href' ),
		rowAt( wrapper, 0 ).find( 'span.importer-action' ).text(),
	] ).toEqual( [
		'Install Now', [ 'install-now' ], 'detached-importer', 'Detached', 'Install Detached now',
		'Details', [ 'thickbox', 'open-plugin-details-modal' ], 'More information about Detached', '/wp-admin/plugin-install.php?tab=plugin-information&plugin=detached-importer&from=import',
		'Install Now | Details',
	] );
} );

test( 'actions: on a subsite the row tells to install from the main site, its link the main site\'s Import', async () => {
	const wrapper = await mountImport( importData( { importers: [ textRow() ] } ) );
	const action = rowAt( wrapper, 0 ).find( 'span.importer-action' );
	expect( [ action.text(), action.find( 'a' ).attributes( 'href' ), action.find( '.install-now' ).exists() ] ).toEqual( [ 'This importer is not installed. Please install importers from the main site.', 'http://localhost/wp-admin/import.php', false ] );
} );

test( 'actions: Run Importer of a registered importer opens its screen through the router', async () => {
	const wrapper = await mountImport( importData( { importers: [ runRow() ] } ) );
	await rowAt( wrapper, 0 ).find( 'span.importer-action a' ).trigger( 'click' );
	expect( wrapper.record.navigated ).toEqual( [ '/wp-admin/admin.php?import=detached-fixture' ] );
} );

test( 'invalid notice: the classic error above the intro, its slug in strong', async () => {
	const wrapper = await mountImport( importData( { invalid: { markup: '<strong>Error:</strong> The <strong>mt</strong> importer is invalid or is not installed.' } } ) );
	const notice = wrapper.find( '.wp-admin-import > div.notice.error' );
	expect( [ notice.find( 'p' ).text(), notice.findAll( 'strong' ).map( ( strong ) => strong.text() ), notice.element.nextElementSibling.textContent ] ).toEqual( [ 'Error: The mt importer is invalid or is not installed.', [ 'Error:', 'mt' ], INTRO ] );
} );

test( 'invalid notice: none without `invalid`', async () => {
	const wrapper = await mountImport();
	expect( wrapper.find( '.notice.error' ).exists() ).toBe( false );
} );

test( 'names as text: an importer\'s name and description run nothing, nor does a {{ }} in them', async () => {
	const evil = { ...runRow(), name: 'Fixture <img src=x onerror="window.__ran=1">{{ 7*7 }}', description: 'Fixture <img src=x onerror="window.__ran=1"> importer <script>window.__ran=1</script><em>now</em>' };
	const wrapper = await mountImport( importData( { importers: [ evil ] } ) );
	const row = rowAt( wrapper, 0 );
	expect( [ row.find( '.importer-title' ).text(), row.find( '.importer-desc' ).text(), row.find( 'img' ).exists(), row.find( 'script' ).exists(), row.find( '.importer-desc em' ).text(), window.__ran ] ).toEqual( [ 'Fixture {{ 7*7 }}', 'Fixture  importer now', false, false, 'now', undefined ] );
} );

test( 'names as text: the name updates.js reads is the text of the name markup', () => {
	expect( importerName( { name: 'Movable Type <em>and</em> TypePad<script>x()</script>' } ) ).toBe( 'Movable Type and TypePad' );
} );

test( 'names as text: what import_filters printed shows after the directory sentence, as classic prints it, and its script runs', async () => {
	const wrapper = await mountImport( importData( { filtersHtml: '<p class="detached-fixture-import-filters">Fixture import filters</p><script>window.__detachedFixtureImportFilters = true;</script>' } ) );
	const filters = wrapper.find( '.detached-fixture-import-filters' );
	expect( [ filters.text(), window.__detachedFixtureImportFilters, wrapper.find( '.import-directory' ).element.compareDocumentPosition( filters.element ) & Node.DOCUMENT_POSITION_FOLLOWING ] ).toEqual( [ 'Fixture import filters', true, Node.DOCUMENT_POSITION_FOLLOWING ] );
} );

test( 'fallback: the seven built-in importers when the API cannot be read, each with Install Now and Details', async () => {
	const wrapper = await mountImport( importData( { importers: BUILT_IN } ) );
	const rows = wrapper.findAll( 'tr.importer-item' );
	expect( rows.map( ( row ) => [ row.find( '.importer-title' ).text(), row.findAll( '.importer-action a' ).map( ( a ) => a.text() ) ] ) ).toEqual( [
		[ 'Blogger', [ 'Install Now', 'Details' ] ],
		[ 'Categories and Tags Converter', [ 'Install Now', 'Details' ] ],
		[ 'LiveJournal', [ 'Install Now', 'Details' ] ],
		[ 'Movable Type and TypePad', [ 'Install Now', 'Details' ] ],
		[ 'RSS', [ 'Install Now', 'Details' ] ],
		[ 'Tumblr', [ 'Install Now', 'Details' ] ],
		[ 'WordPress', [ 'Install Now', 'Details' ] ],
	] );
} );

test( 'fallback: no importers shows the classic text and no table', async () => {
	const wrapper = await mountImport( importData( { importers: [], none: 'No importers are available.' } ) );
	expect( [ wrapper.find( '.wp-admin-import > p.import-none' ).text(), wrapper.find( 'table.importers' ).exists() ] ).toEqual( [ 'No importers are available.', false ] );
} );

test( 'a failed read says so, and shows no table', async () => {
	const wrapper = await mountImport( { failed: true } );
	expect( [ wrapper.find( '.wp-admin-import-failed' ).text(), wrapper.find( 'table.importers' ).exists() ] ).toEqual( [ 'The importers could not be loaded.', false ] );
} );
