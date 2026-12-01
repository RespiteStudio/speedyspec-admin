/** @jest-environment jsdom */
// The file editors in the network admin (core/file-editor 1.1.0, `network/theme-editor.php` and
// `network/plugin-editor.php`): the same page runs from its data's `context` (`network`). The
// screen is the network's (`theme-editor-network`, `plugin-editor-network`), Select opens the
// network's address, the file list and the parent link open the addresses WordPress gives
// (`network/…`), Go back asks from the network's address, and the routes the page sends itself
// (file-editor/save, file-editor/warning) carry `context=network`, with the request bodies as
// WordPress gave them. The site's page is unchanged.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { editorArea } from '../../../site/components/core/file-editor.js';
import { areaPath } from '../../../site/components/core/list-table-parts/page-chrome.js';
import { host, leaf, loadContracts, mountEditor, pluginEditorData, settle, themeEditorData, warning } from './data.mjs';

const bodyClass = document.body.className;
const PLAIN = { codeEditorApi: null };
const SAVE = 'wp-admin/v1/file-editor/save';
const WARNING = 'wp-admin/v1/file-editor/warning';
const dialogOf = ( wrapper ) => wrapper.find( '#file-editor-warning' );

const networkPath = ( file, theme = 'twentytwentyone' ) => 'network/theme-editor.php?' + new URLSearchParams( { file, theme } ).toString();

/** The network's Theme File Editor data: `context` `network`, the network's file list. */
const networkThemeData = ( over = {} ) => themeEditorData( {
	context: 'network',
	tree: [
		leaf( 'Stylesheet', networkPath( 'style.css' ), { detail: 'style.css' } ),
		leaf( 'Theme Functions', networkPath( 'functions.php' ), { detail: 'functions.php', current: true } ),
	],
	...over,
} );

/** The network's Plugin File Editor data. */
const networkPluginData = ( over = {} ) => pluginEditorData( {
	context: 'network',
	tree: [ leaf( 'akismet.php', 'network/plugin-editor.php?file=akismet%2Fakismet.php&plugin=akismet%2Fakismet.php', { current: true } ) ],
	...over,
} );

const networkHost = ( file = 'theme-editor.php', search = '?file=functions.php' ) => host( { origin: 'http://localhost', pathname: '/wp-admin/network/' + file, search } );

beforeEach( async () => {
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
} );
afterEach( () => {
	document.body.className = bodyClass;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: the area of each editor from its data\'s context, the screen and the file', () => {
	expect( [
		editorArea( networkThemeData() ),
		editorArea( networkPluginData() ),
		editorArea( themeEditorData() ),
		editorArea( pluginEditorData() ),
		editorArea( { kind: 'theme', context: 'elsewhere' } ),
	] ).toEqual( [
		{ context: 'network', screenId: 'theme-editor-network', file: 'network/theme-editor.php' },
		{ context: 'network', screenId: 'plugin-editor-network', file: 'network/plugin-editor.php' },
		{ context: 'site', screenId: 'theme-editor', file: 'theme-editor.php' },
		{ context: 'site', screenId: 'plugin-editor', file: 'plugin-editor.php' },
		{ context: 'site', screenId: 'theme-editor', file: 'theme-editor.php' },
	] );
} );

test( 'page from data: areaPath() puts a file in the network admin, and leaves the site\'s', () => {
	expect( [ areaPath( 'theme-editor.php', 'network' ), areaPath( 'theme-editor.php', 'site' ), areaPath( 'profile.php', 'user' ), areaPath( 'plugins.php' ) ] ).toEqual( [
		'network/theme-editor.php',
		'theme-editor.php',
		'user/profile.php',
		'plugins.php',
	] );
} );

test( 'page from data: the network\'s file list opens the network\'s address through the router', async () => {
	const record = networkHost();
	const wrapper = await mountEditor( networkThemeData(), record, PLAIN );
	await wrapper.find( '#templateside a[role="treeitem"]' ).trigger( 'click' );
	expect( record.navigated ).toEqual( [ '/wp-admin/network/theme-editor.php?file=style.css&theme=twentytwentyone' ] );
} );

test( 'page from data: the network\'s parent link opens the network\'s address', async () => {
	const record = networkHost();
	const treeNote = { text: 'This child theme inherits templates from a parent theme, %s.', parent: { label: 'Parent', path: 'network/theme-editor.php?theme=parent' } };
	const wrapper = await mountEditor( networkThemeData( { treeNote } ), record, PLAIN );
	await wrapper.find( '#templateside li.howto a' ).trigger( 'click' );
	expect( record.navigated ).toEqual( [ '/wp-admin/network/theme-editor.php?theme=parent' ] );
} );

test( 'page from data: Select opens the chosen theme on the network\'s address', async () => {
	const record = networkHost();
	const wrapper = await mountEditor( networkThemeData(), record, PLAIN );
	await wrapper.find( 'select#theme' ).setValue( 'twentytwentyfive' );
	await wrapper.find( '.fileedit-sub form' ).trigger( 'submit' );
	expect( record.navigated ).toEqual( [ '/wp-admin/network/theme-editor.php?theme=twentytwentyfive' ] );
} );

test( 'page from data: Select opens the chosen plugin on the network\'s address', async () => {
	const record = networkHost( 'plugin-editor.php', '' );
	const wrapper = await mountEditor( networkPluginData(), record, PLAIN );
	await wrapper.find( 'select#plugin' ).setValue( 'hello.php' );
	await wrapper.find( '.fileedit-sub form' ).trigger( 'submit' );
	expect( record.navigated ).toEqual( [ '/wp-admin/network/plugin-editor.php?plugin=hello.php' ] );
} );

test( 'save and warning routes carry context: Update File posts the save request as given, with context=network in the route', async () => {
	api.respondWith( async () => ( { message: 'File edited successfully.' } ) );
	const wrapper = await mountEditor( networkThemeData(), networkHost(), PLAIN );
	await wrapper.find( '#newcontent' ).setValue( "<?php\n// Network.\n" );
	await wrapper.find( 'form#template' ).trigger( 'submit' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: SAVE + '?context=network', payload: { kind: 'theme', theme: 'twentytwentyone', file: 'functions.php', nonce: 'abc123', newcontent: "<?php\n// Network.\n" } } ] );
} );

test( 'save and warning routes carry context: the network\'s Plugin File Editor saves in the network admin', async () => {
	api.respondWith( async () => ( { message: 'File edited successfully.' } ) );
	const wrapper = await mountEditor( networkPluginData(), networkHost( 'plugin-editor.php', '' ), PLAIN );
	await wrapper.find( 'form#template' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ SAVE + '?context=network' ] );
} );

test( 'save and warning routes carry context: I understand posts the dismissal with context=network', async () => {
	api.respondWith( async () => ( { dismissed: true } ) );
	const wrapper = await mountEditor( networkThemeData( { warning: warning() } ), networkHost(), PLAIN );
	await dialogOf( wrapper ).find( 'button.file-editor-warning-dismiss' ).trigger( 'click' );
	await settle();
	expect( [ api.calls, dialogOf( wrapper ).exists() ] ).toEqual( [ [ { method: 'POST', route: WARNING + '?context=network', payload: { pointer: 'theme_editor_notice' } } ], false ] );
} );

test( 'save and warning routes carry context: the site\'s editor sends its routes without a context', async () => {
	api.respondWith( async () => ( { message: 'File edited successfully.' } ) );
	const wrapper = await mountEditor( themeEditorData( { warning: warning() } ), host(), PLAIN );
	await dialogOf( wrapper ).find( 'button.file-editor-warning-dismiss' ).trigger( 'click' );
	await wrapper.find( 'form#template' ).trigger( 'submit' );
	await settle();
	expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ WARNING, SAVE ] );
} );

test( 'Go back asks WordPress from the network\'s address and goes where it says, under network/', async () => {
	const record = networkHost();
	record.previous = '/wp-admin/network/plugins.php?plugin_status=all';
	record.lookupAnswer = { page: { data: networkThemeData( { warning: warning( { goBack: { label: 'Go back', path: 'network/plugins.php?plugin_status=all' } } ) } ) } };
	const wrapper = await mountEditor( networkThemeData( { warning: warning() } ), record, PLAIN );
	const back = dialogOf( wrapper ).find( 'a.file-editor-warning-go-back' );
	await back.trigger( 'click' );
	await settle();
	expect( [ record.looked, back.attributes( 'href' ), record.followed ] ).toEqual( [
		[ '/wp-admin/network/theme-editor.php?file=functions.php&_wp_http_referer=network%2Fplugins.php%3Fplugin_status%3Dall' ],
		'/wp-admin/network/plugins.php?plugin_status=all',
		[ { redirect: 'network/plugins.php?plugin_status=all' } ],
	] );
} );
