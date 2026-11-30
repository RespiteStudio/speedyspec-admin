/** @jest-environment jsdom */
// The auto-update box of WordPress Updates (core_auto_updates_settings()): the status, the switch
// with its classic class when WordPress offers it, the auto-update message; the switch posts its
// request and follows the answer to classic's saved address; a failed answer is said in a page
// notice; a version control checkout has its text and no switch.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import {
	DISABLE_LABEL, ENABLE_LABEL, MAJOR_STATUS, MINOR_STATUS, VCS_STATUS, apiError, autoUpdates, coreSection, host, loadContracts, mountUpdateCore,
	settle, target, toggle, updateCoreData,
} from './data.mjs';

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
	jest.restoreAllMocks();
	resetContracts();
} );

const mountBox = ( over, record = host() ) => mountUpdateCore( updateCoreData( { core: coreSection( { autoUpdates: autoUpdates( over ) } ) } ), record );
const status = ( wrapper ) => wrapper.find( 'p.auto-update-status' );

test( 'maintenance releases only: the status, then on a new line Enable automatic updates for all new versions with its classic class', async () => {
	const wrapper = await mountBox();
	expect( status( wrapper ).text() ).toBe( MINOR_STATUS + ENABLE_LABEL );
	expect( status( wrapper ).find( 'br' ).exists() ).toBe( true );
	const link = status( wrapper ).find( 'a' );
	expect( link.classes() ).toEqual( [ 'core-auto-update-settings-link', 'core-auto-update-settings-link-enable' ] );
	expect( link.text() ).toBe( ENABLE_LABEL );
} );

test( 'the switch posts its request and follows the answer to core-major-auto-updates-saved=enabled', async () => {
	const record = host();
	api.respondWith( async () => target( 'update-core.php?core-major-auto-updates-saved=enabled' ) );
	const wrapper = await mountBox( {}, record );
	await status( wrapper ).find( 'a' ).trigger( 'click' );
	await settle();
	expect( api.calls ).toEqual( [ { method: 'POST', route: 'wp-admin/v1/updates/core/auto-updates', payload: { value: 'enable' } } ] );
	expect( record.followed ).toEqual( [ target( 'update-core.php?core-major-auto-updates-saved=enabled' ) ] );
} );

test( 'every new version: the status, the auto-update message above it, and Switch to maintenance releases only posting disable', async () => {
	const record = host();
	api.respondWith( async () => target( 'update-core.php?core-major-auto-updates-saved=disabled' ) );
	const message = 'Automatic update scheduled for November 30, 2026 at 9:15 pm UTC.';
	const wrapper = await mountBox( { status: MAJOR_STATUS, toggle: toggle( 'disable' ), message }, record );
	expect( status( wrapper ).text() ).toBe( MAJOR_STATUS + DISABLE_LABEL );
	expect( status( wrapper ).find( 'a' ).classes() ).toContain( 'core-auto-update-settings-link-disable' );
	const previous = status( wrapper ).element.previousElementSibling;
	expect( previous.tagName ).toBe( 'P' );
	expect( previous.textContent ).toBe( message );
	await status( wrapper ).find( 'a' ).trigger( 'click' );
	await settle();
	expect( api.calls.map( ( call ) => call.payload ) ).toEqual( [ { value: 'disable' } ] );
	expect( record.followed ).toEqual( [ target( 'update-core.php?core-major-auto-updates-saved=disabled' ) ] );
} );

test( 'a version control checkout: its text and no switch', async () => {
	const wrapper = await mountBox( { status: VCS_STATUS, toggle: null } );
	expect( status( wrapper ).text() ).toBe( VCS_STATUS );
	expect( status( wrapper ).find( 'a' ).exists() ).toBe( false );
	expect( status( wrapper ).find( 'br' ).exists() ).toBe( false );
} );

test( 'a failed answer: the switch\'s error is said in a page notice and nothing is followed', async () => {
	const record = host();
	api.respondWith( async () => {
		throw apiError( 'Fixture auto-updates failure.' );
	} );
	const wrapper = await mountBox( {}, record );
	await status( wrapper ).find( 'a' ).trigger( 'click' );
	await settle();
	expect( record.notices ).toEqual( [ { type: 'error', message: 'Fixture auto-updates failure.', dismissible: true, scope: 'page' } ] );
	expect( record.followed ).toEqual( [] );
} );
