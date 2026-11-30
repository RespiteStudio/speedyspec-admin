/** @jest-environment jsdom */
// The updates.js document events (package-parts/events.js): the native Plugins pages trigger
// them on jQuery( document ) with the classic response shape, so plugin listeners still hear
// them; without jQuery nothing happens.
import { afterEach, expect, jest, test } from '@jest/globals';
import { announce, classicJob, EVENTS } from '../../../site/components/core/package-parts/events.js';
import { emptyQueue, enqueue, settle, start, abandon } from '../../../site/components/core/package-parts/queue.js';

const DETAIL = { slug: 'hello-dolly', plugin: 'hello-dolly/hello.php', pluginName: 'Hello Dolly', oldVersion: '1.6', newVersion: '1.7.2', errorCode: '', errorMessage: '' };

/** A jQuery double that records each trigger on the object it wraps. */
function stubJQuery() {
	const triggers = [];
	const jQuery = jest.fn( ( target ) => ( {
		trigger: ( name, detail ) => triggers.push( { target, name, detail } ),
	} ) );
	window.jQuery = jQuery;
	return triggers;
}

afterEach( () => {
	delete window.jQuery;
	jest.restoreAllMocks();
} );

test( 'the twelve updates.js events, in classic names (the card activation\'s two since core/plugin-install)', () => {
	expect( EVENTS.filter( ( name ) => ! name.startsWith( 'wp-theme-' ) && ! name.startsWith( 'wp-importer-' ) ).sort() ).toEqual( [
		'credential-modal-cancel',
		'wp-plugin-activate-error', 'wp-plugin-activate-success',
		'wp-plugin-delete-error', 'wp-plugin-delete-success', 'wp-plugin-deleting',
		'wp-plugin-install-error', 'wp-plugin-install-success', 'wp-plugin-installing',
		'wp-plugin-update-error', 'wp-plugin-update-success', 'wp-plugin-updating',
	] );
} );

test( 'the importer install\'s two events of Import (updates.js installImporterSuccess() and installImporterError())', () => {
	expect( EVENTS.filter( ( name ) => name.startsWith( 'wp-importer-' ) ) ).toEqual( [ 'wp-importer-install-success', 'wp-importer-install-error' ] );
} );

test( 'the importer events are triggered with the classic response shape', () => {
	const triggers = stubJQuery();
	const success = { install: 'plugin', slug: 'detached-importer', pluginName: 'Detached Importer', plugin: 'detached-importer/detached-importer.php', activateUrl: '' };
	const error = { install: 'plugin', slug: 'detached-importer', pluginName: 'Detached', errorCode: 'fixture_failure', errorMessage: 'Fixture failure.' };
	announce( 'wp-importer-install-success', success );
	announce( 'wp-importer-install-error', error );
	expect( triggers ).toEqual( [ { target: document, name: 'wp-importer-install-success', detail: success }, { target: document, name: 'wp-importer-install-error', detail: error } ] );
} );

test( 'with jQuery, announce triggers the event once on the document with the detail', () => {
	const triggers = stubJQuery();
	announce( 'wp-plugin-install-success', DETAIL );
	expect( triggers ).toEqual( [ { target: document, name: 'wp-plugin-install-success', detail: DETAIL } ] );
} );

test( 'a name that is not one of the twelve triggers nothing', () => {
	const triggers = stubJQuery();
	announce( 'wp-activating-plugin', DETAIL );
	expect( triggers ).toEqual( [] );
} );

test( 'without jQuery, nothing throws', () => {
	expect( () => announce( 'wp-plugin-updating', DETAIL ) ).not.toThrow();
} );

test( 'a listener that throws does not break the page: the error is logged', () => {
	const warn = jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	window.jQuery = () => ( { trigger: () => {
		throw new Error( 'plugin listener' );
	} } );
	expect( () => announce( 'wp-plugin-deleting', DETAIL ) ).not.toThrow();
	expect( warn ).toHaveBeenCalledTimes( 1 );
} );

const CREDENTIALS = { hostname: 'h', username: 'u', password: 's3cret', connection_type: 'ftp', public_key: '/k.pub', private_key: '/k' };

// The jobs classic updates.js queues (wp.updates.ajax(): `{ action, data }`), with the data each
// caller builds: updatePlugin( { plugin, slug } ), installPlugin( { slug } ), deletePlugin( { plugin, slug } ).
test.each( [
	[ 'update', { plugin: 'a/a.php', slug: 'a' }, { action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a' } } ],
	[ 'install', { slug: 'a' }, { action: 'install-plugin', data: { slug: 'a' } } ],
	[ 'delete', { plugin: 'a/a.php', slug: 'a' }, { action: 'delete-plugin', data: { plugin: 'a/a.php', slug: 'a' } } ],
] )( 'classicJob maps a queued %s job to classic updates.js\'s job, without credentials or other fields', ( kind, body, classic ) => {
	const job = { kind, key: 'a/a.php', body: { ...body, ...CREDENTIALS, overwrite: '', screen: 'plugins' } };
	expect( classicJob( job ) ).toEqual( classic );
	expect( classicJob( job, 'plugin' ) ).toEqual( classic );
	expect( job.body.password ).toBe( 's3cret' );
} );

test( 'classicJob: not a queue job, or an unknown package type, gives null', () => {
	expect( classicJob( { action: 'update-plugin', data: {} } ) ).toBeNull();
	expect( classicJob( { kind: 'update', key: 'a', body: {} }, 'widget' ) ).toBeNull();
} );

test( 'credential-modal-cancel: each dropped job is announced once, in classic shape, without credentials', () => {
	const triggers = stubJQuery();
	let queue = enqueue( enqueue( emptyQueue(), { kind: 'update', key: 'a/a.php', body: { plugin: 'a/a.php', slug: 'a' } } ), { kind: 'delete', key: 'b/b.php', body: { plugin: 'b/b.php', slug: 'b' } } );
	queue = settle( start( queue ).queue, 'a/a.php', { ok: false, error: { code: 'fs_credentials_required' } } );
	// A second prompt after an earlier resume: the bodies carry the earlier credentials.
	queue = { ...queue, jobs: queue.jobs.map( ( item ) => ( { ...item, body: { ...item.body, ...CREDENTIALS } } ) ) };
	for ( const dropped of abandon( queue ).dropped ) {
		announce( 'credential-modal-cancel', dropped );
	}
	expect( triggers.map( ( { name, detail } ) => [ name, detail ] ) ).toEqual( [
		[ 'credential-modal-cancel', { action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a' } } ],
		[ 'credential-modal-cancel', { action: 'delete-plugin', data: { plugin: 'b/b.php', slug: 'b' } } ],
	] );
	expect( JSON.stringify( triggers ) ).not.toContain( 's3cret' );
} );

test( 'a classic listener reading job.action and job.data.plugin works (core\'s own cancel listener)', () => {
	const read = [];
	window.jQuery = () => ( { trigger: ( name, job ) => read.push( [ job.action, job.data.plugin ] ) } );
	const warn = jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
	announce( 'credential-modal-cancel', { kind: 'update', key: 'a/a.php', body: { plugin: 'a/a.php', slug: 'a' } } );
	expect( read ).toEqual( [ [ 'update-plugin', 'a/a.php' ] ] );
	expect( warn ).not.toHaveBeenCalled();
} );

test( 'the -ing events given a queue job carry the classic args (its data), as updates.js passes them', () => {
	const triggers = stubJQuery();
	announce( 'wp-plugin-updating', { kind: 'update', key: 'a/a.php', body: { plugin: 'a/a.php', slug: 'a', ...CREDENTIALS } } );
	announce( 'wp-plugin-installing', { kind: 'install', key: 'a', body: { slug: 'a' } } );
	expect( triggers.map( ( { detail } ) => detail ) ).toEqual( [ { plugin: 'a/a.php', slug: 'a' }, { slug: 'a' } ] );
} );

test( 'credentials never reach a listener: a response detail and a classic job lose their credential fields', () => {
	const triggers = stubJQuery();
	announce( 'wp-plugin-update-error', { ...DETAIL, password: 's3cret' } );
	announce( 'credential-modal-cancel', { action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a', ...CREDENTIALS } } );
	expect( triggers.map( ( { detail } ) => detail ) ).toEqual( [ DETAIL, { action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a' } } ] );
	expect( JSON.stringify( triggers ) ).not.toContain( 's3cret' );
} );

test( 'credentials never reach a listener in the shape the routes take them: a `credentials` object at any level is dropped', () => {
	const triggers = stubJQuery();
	announce( 'wp-plugin-update-error', { ...DETAIL, credentials: CREDENTIALS, body: { plugin: 'a/a.php', screen: 'plugins', credentials: CREDENTIALS }, data: { nested: [ { credentials: CREDENTIALS, kept: 1 } ] } } );
	announce( 'credential-modal-cancel', { action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a', credentials: CREDENTIALS } } );
	expect( triggers.map( ( { detail } ) => detail ) ).toEqual( [
		{ ...DETAIL, body: { plugin: 'a/a.php', screen: 'plugins' }, data: { nested: [ { kept: 1 } ] } },
		{ action: 'update-plugin', data: { plugin: 'a/a.php', slug: 'a' } },
	] );
	expect( JSON.stringify( triggers ) ).not.toContain( 's3cret' );
} );

test( 'the nine theme events of updates.js, in classic names', () => {
	expect( EVENTS.filter( ( name ) => name.startsWith( 'wp-theme-' ) ).sort() ).toEqual( [
		'wp-theme-delete-error', 'wp-theme-delete-success', 'wp-theme-deleting',
		'wp-theme-install-error', 'wp-theme-install-success', 'wp-theme-installing',
		'wp-theme-update-error', 'wp-theme-update-success', 'wp-theme-updating',
	] );
} );

test( 'classicJob for a theme: updates.js\'s `{ action: \'<kind>-theme\', data: { slug } }`, never the body\'s other keys', () => {
	const body = { slug: 'twentyten', stylesheet: 'twentyten', screen: 'themes', ...CREDENTIALS };
	expect( [ 'update', 'install', 'delete' ].map( ( kind ) => classicJob( { kind, key: 'twentyten', body }, 'theme' ) ) ).toEqual( [
		{ action: 'update-theme', data: { slug: 'twentyten' } },
		{ action: 'install-theme', data: { slug: 'twentyten' } },
		{ action: 'delete-theme', data: { slug: 'twentyten' } },
	] );
} );

test( 'announce for a theme: credential-modal-cancel carries the classic theme job, the -ing events its data', () => {
	const triggers = stubJQuery();
	const job = { kind: 'update', key: 'twentyten', body: { slug: 'twentyten', screen: 'themes', credentials: CREDENTIALS } };
	announce( 'credential-modal-cancel', job, 'theme' );
	announce( 'wp-theme-updating', job, 'theme' );
	expect( triggers.map( ( { name, detail } ) => [ name, detail ] ) ).toEqual( [
		[ 'credential-modal-cancel', { action: 'update-theme', data: { slug: 'twentyten' } } ],
		[ 'wp-theme-updating', { slug: 'twentyten' } ],
	] );
} );
