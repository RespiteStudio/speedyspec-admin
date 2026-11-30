/** @jest-environment jsdom */
// The Plugins section of WordPress Updates (list_plugin_updates()): the heading with its count, the
// intro, `form.upgrade` with the top and bottom buttons, `table.widefat.updates-table` with the
// select-all in its head and foot, and one row per update: the checkbox (none for an update that
// needs a newer PHP), the icon, the name, the texts and the details link; without updates, the
// empty text. Every text WordPress gives is sanitised markup: nothing in it runs.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { E2E_FILE, labels, loadContracts, mountUpdateCore, pluginRow, pluginsSection, settle, updateCoreData } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = '';
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

const mountPlugins = ( section ) => mountUpdateCore( updateCoreData( { core: null, plugins: section, labels: labels() } ) );
const sectionOf = ( wrapper ) => wrapper.find( '.wp-admin-update-core-plugins' );

test( 'rows: the heading with its count, the intro, then the form with the top button, the table and the bottom button', async () => {
	const wrapper = await mountPlugins( pluginsSection() );
	const section = sectionOf( wrapper );
	expect( section.find( 'h2' ).text() ).toBe( 'Plugins (1)' );
	expect( section.find( 'h2 span.count' ).text() ).toBe( '(1)' );
	expect( section.find( 'h2 + p' ).text() ).toBe( 'The following plugins have new versions available. Check the ones you want to update and then click “Update Plugins”.' );
	const form = section.find( 'form.upgrade[name="upgrade-plugins"]' );
	expect( [ ...form.element.children ].map( ( el ) => el.tagName + ( el.id ? '#' + el.id : '' ) ) ).toEqual( [ 'P', 'TABLE#update-plugins-table', 'P' ] );
	expect( [ '#upgrade-plugins', '#upgrade-plugins-2' ].map( ( id ) => [ form.find( id ).attributes( 'class' ), form.find( id ).attributes( 'name' ), form.find( id ).element.value ] ) ).toEqual( [ [ 'button', 'upgrade', 'Update Plugins' ], [ 'button', 'upgrade', 'Update Plugins' ] ] );
	expect( form.find( 'table' ).classes() ).toEqual( [ 'widefat', 'updates-table' ] );
} );

test( 'rows: the select-all in the head and the foot, with their labels', async () => {
	const wrapper = await mountPlugins( pluginsSection() );
	const table = wrapper.find( '#update-plugins-table' );
	expect( table.find( 'thead td.check-column input#plugins-select-all' ).exists() ).toBe( true );
	expect( table.find( 'thead label[for="plugins-select-all"]' ).text() ).toBe( 'Select All' );
	expect( table.find( 'tfoot td.check-column input#plugins-select-all-2' ).exists() ).toBe( true );
	expect( table.find( 'tfoot label[for="plugins-select-all-2"]' ).text() ).toBe( 'Select All' );
} );

test( 'rows: the checkbox with its classic id, name, value and hidden label, the dashicon, the name, the texts and the details link', async () => {
	const wrapper = await mountPlugins( pluginsSection() );
	const row = wrapper.find( '#update-plugins-table tbody.plugins tr' );
	const checkbox = row.find( 'td.check-column input[type="checkbox"]' );
	expect( [ checkbox.attributes( 'name' ), checkbox.attributes( 'id' ), checkbox.element.value ] ).toEqual( [ 'checked[]', pluginRow().checkboxId, E2E_FILE ] );
	expect( row.find( `label[for="${ pluginRow().checkboxId }"] .screen-reader-text` ).text() ).toBe( 'Select E2E Test Plugin' );
	const title = row.find( 'td.plugin-title > p' );
	expect( title.find( 'span.dashicons.dashicons-admin-plugins' ).exists() ).toBe( true );
	expect( title.find( 'strong' ).text() ).toBe( 'E2E Test Plugin' );
	expect( title.text().replace( /\s+/g, ' ' ).trim() ).toBe( 'E2E Test Plugin You have version 1.0 installed. Update to 2.0. View version 2.0 details.Compatibility with WordPress 7.2: Yes (according to its author)' );
	const details = title.find( 'a.open-plugin-details-modal' );
	expect( [ details.text(), details.attributes( 'aria-label' ) ] ).toEqual( [ 'View version 2.0 details.', 'View E2E Test Plugin version 2.0 details' ] );
	expect( title.findAll( 'br' ) ).toHaveLength( 1 );
} );

test( 'rows: an icon from WordPress.org is an img.plugin-icon; the PHP annotation opens a paragraph, as classic', async () => {
	const row = pluginRow( E2E_FILE, {
		icon: { src: 'https://ps.w.org/e2e-test-plugin/assets/icon.svg', srcset: null },
		lines: [ 'Compatibility with WordPress 7.2: Not tested', 'This update does not work with your version of PHP.&nbsp;<a href="https://wordpress.org/support/update-php/">Learn more about updating PHP</a>.', '<em>Fixture annotation.</em>' ],
	} );
	const wrapper = await mountPlugins( pluginsSection( [ row ] ) );
	const cell = wrapper.find( '#update-plugins-table tbody td.plugin-title' );
	expect( cell.find( 'img.plugin-icon' ).attributes() ).toMatchObject( { src: 'https://ps.w.org/e2e-test-plugin/assets/icon.svg', alt: '' } );
	expect( cell.findAll( ':scope > p' ).map( ( p ) => p.find( 'em' ).exists() ) ).toEqual( [ false, true ] );
	expect( cell.findAll( ':scope > p' )[ 1 ].text() ).toBe( 'Fixture annotation.' );
} );

test( 'rows: an update that needs a newer PHP has no checkbox in its cell', async () => {
	const wrapper = await mountPlugins( pluginsSection( [ pluginRow( E2E_FILE, { checkbox: false } ) ] ) );
	const cell = wrapper.find( '#update-plugins-table tbody td.check-column' );
	expect( [ cell.exists(), cell.find( 'input' ).exists() ] ).toEqual( [ true, false ] );
} );

test( 'rows: no details link without one (WordPress gives none without a slug)', async () => {
	const wrapper = await mountPlugins( pluginsSection( [ pluginRow( E2E_FILE, { details: null } ) ] ) );
	expect( wrapper.find( 'a.open-plugin-details-modal' ).exists() ).toBe( false );
} );

test( 'empty: the heading and Your plugins are all up to date., no form', async () => {
	const wrapper = await mountPlugins( pluginsSection( [] ) );
	const section = sectionOf( wrapper );
	expect( [ section.find( 'h2' ).text(), section.find( 'h2 + p' ).text(), section.find( 'form' ).exists() ] ).toEqual( [ 'Plugins', 'Your plugins are all up to date.', false ] );
} );

test( 'without update_plugins there is no Plugins section', async () => {
	const wrapper = await mountPlugins( null );
	expect( sectionOf( wrapper ).exists() ).toBe( false );
} );

test( 'the sections come in classic\'s order: core, plugins, themes, translations, then the preamble', async () => {
	const wrapper = await mountUpdateCore( updateCoreData( {
		plugins: pluginsSection( [] ),
		themes: { title: 'Themes', count: null, intro: null, childNote: null, submit: 'Update Themes', selectAll: 'Select All', empty: 'Your themes are all up to date.', autoUpdateNotice: null, items: [] },
		translations: { title: 'Translations', count: null, intro: [], submit: 'Update Translations', selectAll: 'Select All', empty: 'Your translations are all up to date.', items: [], request: null },
		preambleHtml: '<div class="detached-fixture-preamble">Fixture preamble</div>',
		labels: labels(),
	} ) );
	const order = [ ...wrapper.element.querySelectorAll( 'h2.response, .wp-admin-update-core-plugins, .wp-admin-update-core-themes, .wp-admin-update-core-translations, .detached-fixture-preamble' ) ].map( ( el ) => el.className );
	expect( order ).toEqual( [ 'response', 'wp-admin-update-core-plugins', 'wp-admin-update-core-themes', 'wp-admin-update-core-translations', 'detached-fixture-preamble' ] );
} );

test( 'notice as markup: a name and an upgrade notice with markup show as sanitised markup, and nothing in them runs', async () => {
	const row = pluginRow( E2E_FILE, {
		name: 'E2E <img src=x onerror="window.__ran=1">Plugin',
		lines: [ 'Compatibility with WordPress 7.2: Yes (according to its author)', 'Fixture  notice' ],
		markup: 'You have version 1.0 installed. Update to <script>window.__ran=1</script>2.0.',
	} );
	const wrapper = await mountPlugins( pluginsSection( [ row ] ) );
	await settle();
	const cell = wrapper.find( '#update-plugins-table tbody td.plugin-title' );
	expect( cell.find( 'img' ).exists() ).toBe( false );
	expect( cell.find( 'script' ).exists() ).toBe( false );
	expect( cell.text() ).toContain( 'Fixture  notice' );
	expect( window.__ran ).toBeUndefined();
} );

test( 'the auto-update notice WordPress appended to the last line shows as given', async () => {
	const row = pluginRow( E2E_FILE, { autoUpdate: true, lines: [ 'Compatibility with WordPress 7.2: Yes (according to its author) | Automatic update scheduled in 12 hours.' ] } );
	const wrapper = await mountPlugins( pluginsSection( [ row ] ) );
	expect( wrapper.find( 'td.plugin-title' ).text() ).toContain( '| Automatic update scheduled in 12 hours.' );
} );
