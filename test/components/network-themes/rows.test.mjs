/** @jest-environment jsdom */
// The rows of the network Themes list (core/network-themes, network-themes/table.js and rows.js) as
// WP_MS_Themes_List_Table::single_row() prints them: the checkbox, the name and its row actions,
// the description with the broken theme's notice and the meta line, the plugin columns; Network
// Enable and Network Disable as requests the page posts and follows; names and texts that run
// nothing; and rowsWith(), the rows from the data and the answers shown.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { rowsWith } from '../../../site/components/core/ms-themes-parts/rows.js';
import { STATUS, apiError, host, loadContracts, mountThemes, row, rowIds, settle, themeRow, themesData } from './data.mjs';

// jsdom cannot navigate: a click on a link is stopped at the document, after the page has seen it.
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
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
	document.body.innerHTML = '';
} );

test( 'rows: each theme a tr with its data-slug and classes, its checkbox checked[] with its hidden label, the name in th.theme-title', async () => {
	const wrapper = await mountThemes();
	expect( rowIds( wrapper ) ).toEqual( [ 'alpha', 'beta', 'gamma' ] );
	const alpha = themeRow( wrapper, 'alpha' );
	expect( alpha.classes() ).toEqual( [ 'active' ] );
	const box = alpha.find( 'td.check-column input[type="checkbox"]' );
	expect( box.attributes( 'name' ) ).toBe( 'checked[]' );
	expect( box.element.value ).toBe( 'alpha' );
	expect( alpha.find( 'td.check-column label .screen-reader-text' ).text() ).toBe( 'Select Theme alpha' );
	const title = alpha.find( 'th.theme-title.column-primary' );
	expect( title.attributes( 'scope' ) ).toBe( 'row' );
	expect( title.attributes( 'aria-label' ) ).toBe( 'Theme alpha' );
	expect( title.find( 'strong' ).text() ).toBe( 'Theme alpha' );
	expect( title.find( 'button.toggle-row .screen-reader-text' ).text() ).toBe( 'Show more details' );
} );

test( 'actions: Network Disable for an enabled theme; Network Enable (class edit) and Delete (class delete) for a disabled one, with their aria labels', async () => {
	const wrapper = await mountThemes();
	const enabled = themeRow( wrapper, 'alpha' ).findAll( '.row-actions.visible > span' );
	expect( enabled.map( ( span ) => [ span.classes(), span.text() ] ) ).toEqual( [ [ [ 'disable' ], 'Network Disable' ] ] );
	expect( enabled[ 0 ].find( 'a' ).attributes( 'aria-label' ) ).toBe( 'Network Disable Theme alpha' );
	const disabled = themeRow( wrapper, 'beta' ).findAll( '.row-actions.visible > span' );
	expect( disabled.map( ( span ) => [ span.classes(), span.text(), span.find( 'a' ).classes() ] ) ).toEqual( [
		[ [ 'enable' ], 'Network Enable |', [ 'edit' ] ],
		[ [ 'delete' ], 'Delete', [ 'delete' ] ],
	] );
	expect( disabled[ 1 ].find( 'a' ).attributes( 'aria-label' ) ).toBe( 'Delete Theme beta' );
} );

test( 'actions: the main site\'s theme has no Delete when WordPress gives none', async () => {
	const wrapper = await mountThemes( themesData( { items: [ row( 'main', { deletable: false } ) ] } ) );
	expect( themeRow( wrapper, 'main' ).findAll( '.row-actions > span' ).map( ( span ) => span.classes()[ 0 ] ) ).toEqual( [ 'enable' ] );
} );

test( 'actions: Network Enable posts its request (the list in its body) and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php?enabled=1', location: null } ) );
	const items = [ row( 'beta', { actions: [ { action: 'enable', text: 'Network Enable', ariaLabel: 'Network Enable Theme beta', request: { method: 'POST', route: STATUS, body: { stylesheet: 'beta', action: 'enable', list: { theme_status: 'disabled' } } }, confirm: null } ] } ) ];
	const wrapper = await mountThemes( themesData( { items, query: { theme_status: 'disabled' } } ), record );
	await themeRow( wrapper, 'beta' ).find( '.row-actions span.enable a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + STATUS, payload: { stylesheet: 'beta', action: 'enable', list: { theme_status: 'disabled' } } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/themes.php?enabled=1', location: null } ] );
} );

test( 'actions: Network Disable posts its request and follows the answer', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php?disabled=1', location: null } ) );
	const wrapper = await mountThemes( themesData(), record );
	await themeRow( wrapper, 'alpha' ).find( '.row-actions span.disable a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/' + STATUS, payload: { stylesheet: 'alpha', action: 'disable', list: {} } } ] );
	expect( record.followed ).toEqual( [ { redirect: 'network/themes.php?disabled=1', location: null } ] );
} );

test( 'actions: a failed Network Enable is WordPress\'s message in a page notice, and nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture failure.' );
	} );
	const wrapper = await mountThemes( themesData(), record );
	await themeRow( wrapper, 'beta' ).find( '.row-actions span.enable a' ).trigger( 'click' );
	await settle();
	expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'Fixture failure.' ] );
	expect( record.followed ).toEqual( [] );
} );

test( 'actions: in row actions a plugin filtered, a click on the classic Network Enable link runs the native request', async () => {
	const record = host();
	api.respondWith( async () => ( { redirect: 'network/themes.php?enabled=1', location: null } ) );
	const actionsHtml = '<span class="enable"><a href="themes.php?action=enable&amp;theme=beta&amp;paged=1&amp;s&amp;_wpnonce=abc" class="edit" aria-label="Network Enable Theme beta">Network Enable</a> | </span><span class="detached_fixture"><a href="plugins.php?detached-fixture=1" class="detached-fixture-link">Fixture</a></span>';
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { actionsHtml } ) ] } ), record );
	await themeRow( wrapper, 'beta' ).find( '.row-actions span.enable a' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => [ call.route, call.payload.action ] ) ).toEqual( [ [ 'wp-admin/v1/' + STATUS, 'enable' ] ] );
	expect( record.followed ).toHaveLength( 1 );
} );

test( 'description: the theme\'s description, then the meta line: version, the author\'s name linked to its address, the theme site, the parent\'s name in strong', async () => {
	const meta = [
		{ kind: 'version', text: 'Version 1.0', url: null, ariaLabel: null },
		{ kind: 'author', text: 'By Ann Author', url: 'https://example.org/ann', ariaLabel: null, name: 'Ann Author' },
		{ kind: 'site', text: 'Visit Theme Site', url: 'https://example.org/theme', ariaLabel: 'Visit theme site for Theme beta' },
		{ kind: 'parent', text: 'Child theme of Parent', url: null, ariaLabel: null, name: 'Parent' },
	];
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { meta } ) ] } ) );
	const cell = themeRow( wrapper, 'beta' ).find( 'td.column-description.desc' );
	expect( cell.find( '.theme-description p' ).text() ).toBe( 'The theme beta.' );
	const line = cell.find( '.theme-version-author-uri' );
	expect( line.classes() ).toEqual( [ 'inactive', 'second', 'theme-version-author-uri' ] );
	expect( line.text() ).toBe( 'Version 1.0 | By Ann Author | Visit Theme Site | Child theme of Parent' );
	expect( line.findAll( 'a' ).map( ( a ) => [ a.text(), a.attributes( 'href' ), a.attributes( 'aria-label' ) ?? null ] ) ).toEqual( [
		[ 'Ann Author', 'https://example.org/ann', null ],
		[ 'Visit Theme Site', 'https://example.org/theme', 'Visit theme site for Theme beta' ],
	] );
	expect( line.find( 'strong' ).text() ).toBe( 'Parent' );
} );

test( 'description: the names come from the data, not from the server\'s text, which may be translated otherwise', async () => {
	const meta = [
		{ kind: 'author', text: 'Von Ann Author', url: 'https://example.org/ann', ariaLabel: null, name: 'Ann Author' },
		{ kind: 'parent', text: 'Kindthema von Parent', url: null, ariaLabel: null, name: 'Parent' },
	];
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { meta } ) ] } ) );
	const line = themeRow( wrapper, 'beta' ).find( '.theme-version-author-uri' );
	expect( line.find( 'a' ).text() ).toBe( 'Ann Author' );
	expect( line.find( 'a' ).attributes( 'href' ) ).toBe( 'https://example.org/ann' );
	expect( line.find( 'strong' ).text() ).toBe( 'Parent' );
} );

test( 'description: without a name (older data) the author and parent show their text, unlinked', async () => {
	const meta = [
		{ kind: 'author', text: 'By Ann Author', url: 'https://example.org/ann', ariaLabel: null },
		{ kind: 'parent', text: 'Child theme of Parent', url: null, ariaLabel: null },
	];
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { meta } ) ] } ) );
	const line = themeRow( wrapper, 'beta' ).find( '.theme-version-author-uri' );
	expect( line.text() ).toBe( 'By Ann Author | Child theme of Parent' );
	expect( line.find( 'a' ).exists() ).toBe( false );
	expect( line.find( 'strong' ).exists() ).toBe( false );
} );

test( 'description: a broken theme\'s notice comes first, inline markup', async () => {
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { error: '<strong>Broken Theme:</strong> Stylesheet is missing.' } ) ] } ) );
	const notice = themeRow( wrapper, 'beta' ).find( 'td.column-description > .notice.notice-error.inline' );
	expect( notice.text() ).toBe( 'Broken Theme: Stylesheet is missing.' );
	expect( notice.find( 'strong' ).text() ).toBe( 'Broken Theme:' );
} );

test( 'description: an update gives the meta line the class update', async () => {
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { classes: [ 'inactive', 'update' ] } ) ] } ) );
	expect( themeRow( wrapper, 'beta' ).find( '.theme-version-author-uri' ).classes() ).toEqual( [ 'inactive', 'update', 'second', 'theme-version-author-uri' ] );
} );

test( 'name: the active label of Site Themes follows the name, with classic\'s dash', async () => {
	const wrapper = await mountThemes( themesData( { items: [ row( 'beta', { activeLabel: 'Active Theme' } ) ] } ) );
	expect( themeRow( wrapper, 'beta' ).find( 'th.theme-title strong' ).text() ).toBe( 'Theme beta — Active Theme' );
} );

test( 'inert: a name, a description and meta holding markup and template syntax show as text or inline markup and run nothing', async () => {
	const name = '<img src=x onerror="window.__ran=1">{{ constructor }}';
	const items = [ row( 'beta', {
		name,
		checkbox: { selectable: true, label: 'Select ' + name },
		description: 'Plain <em>em</em><img src=x onerror="window.__ran=1"><script>window.__ran = 1;</script> {{ 1 + 1 }}',
		meta: [ { kind: 'author', text: 'By <script>window.__ran=1</script>', url: 'javascript:window.__ran=1', ariaLabel: null } ],
	} ) ];
	const wrapper = await mountThemes( themesData( { items } ) );
	await settle();
	const tr = themeRow( wrapper, 'beta' );
	expect( tr.find( 'th.theme-title strong' ).text() ).toBe( name );
	expect( tr.find( 'th.theme-title' ).attributes( 'aria-label' ) ).toBe( name );
	expect( tr.findAll( 'img' ) ).toHaveLength( 0 );
	expect( tr.findAll( 'script' ) ).toHaveLength( 0 );
	expect( tr.find( '.theme-description em' ).text() ).toBe( 'em' );
	expect( tr.find( '.theme-description p' ).text() ).toContain( '{{ 1 + 1 }}' );
	expect( tr.find( '.theme-version-author-uri' ).text() ).toBe( 'By <script>window.__ran=1</script>' );
	expect( tr.find( '.theme-version-author-uri a' ).exists() ).toBe( false );
	expect( window.__ran ).toBeUndefined();
} );

test( 'plugin cells: a plugin column\'s cell is its HTML, with its script', async () => {
	const columns = [ ...themesData().columns, { key: 'detached_fixture', label: 'Fixture column', labelHtml: null, primary: false, hidden: false, num: false, core: false, sortable: null, sorted: null } ];
	const items = [ row( 'beta', { cells: { detached_fixture: { html: 'Fixture cell beta<script>window.__ran = 1;</script>', error: false } } } ) ];
	const wrapper = await mountThemes( themesData( { columns, items } ) );
	await settle();
	expect( themeRow( wrapper, 'beta' ).find( 'td.detached_fixture.column-detached_fixture' ).text() ).toMatch( /^Fixture cell beta/ );
	expect( window.__ran ).toBe( 1 );
} );

test( 'rowsWith: the data\'s rows in order, each replaced by the row an answer gave; rows without a stylesheet are dropped', () => {
	const items = [ row( 'alpha' ), { name: 'no id' }, row( 'beta' ), null ];
	const fresh = row( 'beta', { classes: [ 'active' ] } );
	expect( rowsWith( items, { beta: fresh } ) ).toEqual( [ items[ 0 ], fresh ] );
	expect( rowsWith( items, {} ) ).toEqual( [ items[ 0 ], items[ 2 ] ] );
	expect( rowsWith( undefined, undefined ) ).toEqual( [] );
} );

