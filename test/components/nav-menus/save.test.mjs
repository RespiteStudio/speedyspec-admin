/** @jest-environment jsdom */
// What Save Menu and Create Menu send (M2, M8, M9, M13), as nav-menu.js eventOnClickMenuSave()
// renumbers the positions and the hidden parent fields hold updateParentMenuItemDBId()'s parent:
// the pure body (nav-menus/save.js), then the page's requests and their answers: the notices
// shown, the page shown again from the answer, the redirect followed, and a failed answer that
// keeps everything the user changed.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { createBody, saveBody, validName } from '../../../site/components/core/nav-menus/save.js';
import { parentOf } from '../../../site/components/core/nav-menus/tree.js';
import { ITEMS, LABELS, addNewData, apiError, clickSave, editor, host, item, itemOf, loadContracts, menusData, mountMenus, settle } from './data.mjs';

const SAVE = 'wp-admin/v1/nav-menus/5';
const bodyClass = document.body.className;

const flat = ( items ) => items.map( ( entry ) => ( { ...entry } ) );

describe( 'save.js', () => {
	test( 'parentOf: the nearest item before at one level less, else 0', () => {
		const items = [ { id: 1, depth: 0 }, { id: 2, depth: 1 }, { id: 3, depth: 2 }, { id: 4, depth: 1 }, { id: 5, depth: 0 } ];
		expect( items.map( ( entry, index ) => parentOf( items, index ) ) ).toEqual( [ 0, 1, 2, 1, 0 ] );
	} );

	test( 'saveBody: positions 1..n in list order, parents from the depths, every field', () => {
		const items = flat( ITEMS() );
		items[ 2 ].title = 'Our team';
		expect( saveBody( { name: 'Main', autoAdd: true, locations: editor().locations }, items ) ).toEqual( {
			name: 'Main',
			autoAdd: true,
			locations: { primary: true, footer: false },
			items: [
				{ id: 11, objectId: 11, object: 'custom', type: 'custom', parentId: 0, position: 1, title: 'Home', url: 'http://localhost:8931/', attrTitle: '', target: '', classes: '', xfn: '', description: '' },
				{ id: 12, objectId: 2, object: 'page', type: 'post_type', parentId: 0, position: 2, title: 'About', url: '', attrTitle: '', target: '', classes: '', xfn: '', description: '' },
				{ id: 13, objectId: 13, object: 'custom', type: 'custom', parentId: 12, position: 3, title: 'Our team', url: 'https://example.org/13', attrTitle: '', target: '', classes: '', xfn: '', description: '' },
				{ id: 14, objectId: 14, object: 'custom', type: 'custom', parentId: 0, position: 4, title: 'Blog', url: 'https://example.org/14', attrTitle: '', target: '', classes: '', xfn: '', description: '' },
			],
		} );
	} );

	test( 'saveBody: a non-custom item sends no URL, as its field is not in the form', () => {
		const body = saveBody( { name: 'Main', autoAdd: false, locations: [] }, [ { ...item( 1, { type: 'post_type', object: 'page', url: 'http://x/' } ) } ] );
		expect( body.items[ 0 ].url ).toBe( '' );
	} );

	test( 'saveBody: no locations (a theme without menus) sends an empty object, always', () => {
		expect( saveBody( { name: 'A', autoAdd: false, locations: null }, [] ).locations ).toEqual( {} );
	} );

	test( 'createBody: the add-new and one-location fields', () => {
		expect( createBody( { name: 'New', autoAdd: false, locations: [ { key: 'primary', checked: true } ] }, [], { useLocation: 'footer', zeroMenuState: false } ) ).toEqual( {
			name: 'New',
			autoAdd: false,
			locations: { primary: true },
			useLocation: 'footer',
			zeroMenuState: false,
			items: [],
		} );
		expect( createBody( { name: 'Menu 1', autoAdd: false, locations: [] }, [], { useLocation: null, zeroMenuState: true } ) ).toMatchObject( { useLocation: '', zeroMenuState: true } );
	} );

	test( 'validName: trimmed non-empty, as the classic check', () => {
		expect( [ validName( '' ), validName( '   ' ), validName( '\t\n' ), validName( ' a ' ), validName( null ) ] ).toEqual( [ false, false, false, true, false ] );
	} );
} );

describe( 'the page', () => {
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

	test( 'Save Menu posts the menu with the whole list', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const wrapper = await mountMenus();
		await clickSave( wrapper );
		await settle();
		expect( [ api.calls.length, api.calls[ 0 ].method, api.calls[ 0 ].route, api.calls[ 0 ].payload.items.map( ( entry ) => [ entry.id, entry.parentId, entry.position ] ) ] ).toEqual( [ 1, 'POST', SAVE, [ [ 11, 0, 1 ], [ 12, 0, 2 ], [ 13, 12, 3 ], [ 14, 0, 4 ] ] ] );
	} );

	test( 'the footer Save Menu and Enter in the name save too', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const wrapper = await mountMenus();
		await clickSave( wrapper, 'footer' );
		await settle();
		await wrapper.find( 'form#update-nav-menu' ).trigger( 'submit' );
		await settle();
		expect( api.calls.map( ( call ) => call.route ) ).toEqual( [ SAVE, SAVE ] );
	} );

	test( 'auto add: checking it sends autoAdd true', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const wrapper = await mountMenus();
		await wrapper.find( '#auto-add-pages' ).setValue( true );
		await clickSave( wrapper );
		await settle();
		expect( api.calls[ 0 ].payload.autoAdd ).toBe( true );
	} );

	test( 'auto add: the checkbox shows what WordPress stored', async () => {
		const wrapper = await mountMenus( menusData( { menu: editor( { autoAdd: true } ) } ) );
		expect( [ wrapper.find( '.auto-add-pages legend' ).text(), wrapper.find( 'label[for="auto-add-pages"]' ).text(), wrapper.find( '#auto-add-pages' ).element.checked ] ).toEqual( [ 'Auto add pages', LABELS.autoAddLabel, true ] );
	} );

	test( 'locations: the checkboxes, "(Currently set to: …)" for one another menu holds', async () => {
		const wrapper = await mountMenus();
		const footer = wrapper.find( '#locations-footer' );
		expect( [
			wrapper.find( '.menu-theme-locations legend' ).text(),
			wrapper.find( '#locations-primary' ).element.checked,
			wrapper.find( '#locations-primary' ).attributes( 'name' ),
			wrapper.find( '#locations-primary' ).attributes( 'aria-describedby' ),
			footer.element.checked,
			footer.attributes( 'aria-describedby' ),
			wrapper.find( '#theme-location-set-footer' ).text(),
			wrapper.find( 'label[for="locations-footer"]' ).text(),
		] ).toEqual( [ 'Menu location', true, 'menu-locations[primary]', undefined, false, 'theme-location-set-footer', '(Currently set to: Footer links)', 'Secondary menu' ] );
	} );

	test( 'locations: unchecking Primary and checking Secondary sends both, as booleans', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const wrapper = await mountMenus();
		await wrapper.find( '#locations-primary' ).setValue( false );
		await wrapper.find( '#locations-footer' ).setValue( true );
		await clickSave( wrapper );
		await settle();
		expect( api.calls[ 0 ].payload.locations ).toEqual( { primary: false, footer: true } );
	} );

	test( 'locations: a location label is text', async () => {
		const wrapper = await mountMenus( menusData( { menu: editor( { locations: [ { key: 'x', label: 'Fixture <img src=x onerror="window.__ran=1"> location', checked: false, heldBy: '<b>B</b>' } ] } ) } ) );
		await settle();
		expect( [ wrapper.find( 'label[for="locations-x"]' ).text(), wrapper.find( '.menu-theme-locations img' ).exists(), wrapper.find( '#theme-location-set-x' ).text(), window.__ran ] ).toEqual( [ 'Fixture <img src=x onerror="window.__ran=1"> location', false, '(Currently set to: <b>B</b>)', undefined ] );
	} );

	test( 'a theme without menus: no Menu location fieldset', async () => {
		const wrapper = await mountMenus( menusData( { menu: editor( { locations: null } ) } ) );
		expect( wrapper.find( '.menu-theme-locations' ).exists() ).toBe( false );
	} );

	test( 'saved: the answer\'s notices show after the tabs, and the page shows the answer\'s page', async () => {
		const fresh = menusData( { menu: editor( { name: 'Main renamed', items: [ item( 11, { title: 'Home', label: 'Home' } ) ] } ) } );
		api.respondWith( async () => ( { notices: [ { type: 'success', markup: '<strong>Main renamed</strong> has been updated.' } ], page: fresh } ) );
		const wrapper = await mountMenus();
		await wrapper.find( '#menu-name' ).setValue( 'Main renamed' );
		await clickSave( wrapper );
		await settle();
		const message = wrapper.find( '#message' );
		expect( [ message.classes(), message.find( 'p' ).text(), message.find( 'p strong' ).exists(), wrapper.find( '#menu-name' ).element.value, wrapper.findAll( '#menu-to-edit > li' ).length, wrapper.record.spoken.includes( 'Main renamed has been updated.' ) ] ).toEqual( [
			expect.arrayContaining( [ 'notice', 'updated', 'is-dismissible' ] ),
			'Main renamed has been updated.',
			true,
			'Main renamed',
			1,
			true,
		] );
	} );

	test( 'saved: the leave warning is cleared', async () => {
		api.respondWith( async () => ( { notices: [], page: menusData() } ) );
		const record = host();
		const wrapper = await mountMenus( menusData(), record );
		await wrapper.find( '#menu-name' ).setValue( 'Changed' );
		await clickSave( wrapper );
		await settle();
		expect( [ record.leave.includes( LABELS.unsavedChanges ), record.leave.at( -1 ), record.dirty.at( -1 ) ] ).toEqual( [ true, null, false ] );
	} );

	test( 'saved with a name error: the error notice, the page as WordPress read it', async () => {
		api.respondWith( async () => ( { notices: [ { type: 'error', markup: 'The menu name <strong>Footer links</strong> conflicts with another menu name. Please try another.' } ], page: menusData() } ) );
		const wrapper = await mountMenus();
		await wrapper.find( '#menu-name' ).setValue( 'Footer links' );
		await clickSave( wrapper );
		await settle();
		expect( [ wrapper.find( '#message' ).classes( 'error' ), wrapper.find( '#message p' ).text() ] ).toEqual( [ true, 'The menu name Footer links conflicts with another menu name. Please try another.' ] );
	} );

	test( 'saved: an answer that redirects is followed', async () => {
		api.respondWith( async () => ( { notices: [], redirect: 'nav-menus.php?menu=9' } ) );
		const record = host();
		const wrapper = await mountMenus( menusData(), record );
		await clickSave( wrapper );
		await settle();
		expect( record.followed ).toEqual( [ { notices: [], redirect: 'nav-menus.php?menu=9' } ] );
	} );

	test( 'carried notices: a redirect whose navigation fails carries nothing to the next page', async () => {
		api.respondWith( async () => ( { notices: [ { type: 'success', markup: '<strong>Main</strong> has been updated.' } ], redirect: 'nav-menus.php?menu=9' } ) );
		const record = host();
		record.provide.router.follow = async () => {
			throw new Error( 'Fixture navigation failure.' );
		};
		const wrapper = await mountMenus( menusData(), record );
		await clickSave( wrapper );
		await settle();
		wrapper.unmount();
		const next = await mountMenus( menusData(), host() );
		expect( next.find( '#message' ).exists() ).toBe( false );
	} );

	test( 'carried notices: a redirect that leaves this page shown carries nothing to a later page', async () => {
		api.respondWith( async () => ( { notices: [ { type: 'success', markup: '<strong>Main</strong> has been updated.' } ], redirect: 'nav-menus.php?menu=9' } ) );
		const wrapper = await mountMenus();
		await clickSave( wrapper );
		await settle();
		wrapper.unmount();
		const next = await mountMenus( menusData(), host() );
		expect( next.find( '#message' ).exists() ).toBe( false );
	} );

	test( 'a failed answer: the error is said, nothing the user changed is lost, the warning stays', async () => {
		api.respondWith( async () => {
			throw apiError( 'Fixture failure.' );
		} );
		const record = host();
		const wrapper = await mountMenus( menusData(), record );
		await wrapper.find( '#menu-name' ).setValue( 'Kept' );
		await wrapper.find( '#edit-menu-item-title-12' ).setValue( 'Kept label' );
		await clickSave( wrapper );
		await settle();
		expect( [
			record.notices.map( ( notice ) => [ notice.type, notice.message ] ),
			wrapper.find( '#menu-name' ).element.value,
			wrapper.find( '#edit-menu-item-title-12' ).element.value,
			itemOf( wrapper, 12 ).find( '.menu-item-title' ).text(),
			record.leave.at( -1 ),
			wrapper.find( '#save_menu_header' ).attributes( 'disabled' ),
		] ).toEqual( [ [ [ 'error', 'Fixture failure.' ] ], 'Kept', 'Kept label', 'Kept label', LABELS.unsavedChanges, undefined ] );
	} );

	test( 'a failed answer: an unreachable WordPress says so', async () => {
		api.respondWith( async () => {
			throw apiError( '', 0, 'admin_upstream_unreachable' );
		} );
		const record = host();
		const wrapper = await mountMenus( menusData(), record );
		await clickSave( wrapper );
		await settle();
		expect( record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'WordPress cannot be reached right now. Please try again in a moment.' ] );
	} );

	test( 'create: Create Menu posts the new menu and follows the answer to it', async () => {
		api.respondWith( async () => ( { notices: [], redirect: 'nav-menus.php?menu=9' } ) );
		const record = host( { origin: 'http://localhost', pathname: '/wp-admin/nav-menus.php', search: '?action=edit&menu=0' } );
		const wrapper = await mountMenus( addNewData(), record );
		await wrapper.find( '#menu-name' ).setValue( 'New menu' );
		await wrapper.find( '#locations-primary' ).setValue( true );
		await clickSave( wrapper, 'footer' );
		await settle();
		expect( [ api.calls, record.followed ] ).toEqual( [
			[ { method: 'POST', route: 'wp-admin/v1/nav-menus', payload: { name: 'New menu', autoAdd: false, locations: { primary: true, footer: false }, useLocation: '', zeroMenuState: false, items: [] } } ],
			[ { notices: [], redirect: 'nav-menus.php?menu=9' } ],
		] );
	} );

	test( 'create: a refused name shows the answer\'s notices, nothing followed', async () => {
		const markup = 'The menu name <strong>Main</strong> conflicts with another menu name. Please try another.';
		api.respondWith( async () => {
			throw apiError( 'The menu name Main conflicts with another menu name. Please try another.', 400, 'nav_menu_not_created', { status: 400, notices: [ { type: 'error', markup } ] } );
		} );
		const record = host();
		const wrapper = await mountMenus( addNewData(), record );
		await wrapper.find( '#menu-name' ).setValue( 'Main' );
		await clickSave( wrapper );
		await settle();
		expect( [ wrapper.find( '#message' ).classes( 'error' ), wrapper.find( '#message p' ).text(), record.followed, wrapper.find( '#menu-name' ).element.value ] ).toEqual( [ true, 'The menu name Main conflicts with another menu name. Please try another.', [], 'Main' ] );
	} );

	test( 'create: the one-location case sends the zero-menu state and the use-location', async () => {
		api.respondWith( async () => ( { notices: [], redirect: 'nav-menus.php?menu=9' } ) );
		const wrapper = await mountMenus( addNewData( { menu: editor( { id: 0, name: 'Menu 1', saveLabel: 'Create Menu', items: [], zeroMenuState: true, settingsHidden: true, useLocation: null, footer: null } ), selection: { menuId: 0, addNew: false, oneLocationNoMenus: true, locationsTab: false, recentlyEdited: 0 } } ) );
		await clickSave( wrapper );
		await settle();
		expect( [ api.calls[ 0 ].route, api.calls[ 0 ].payload.zeroMenuState, api.calls[ 0 ].payload.name, wrapper.find( '.menu-settings' ).attributes( 'style' ) ] ).toEqual( [ 'wp-admin/v1/nav-menus', true, 'Menu 1', 'display: none;' ] );
	} );

	test( 'create: Use new menu\'s location is sent', async () => {
		api.respondWith( async () => ( { notices: [], redirect: 'nav-menus.php?menu=9' } ) );
		const wrapper = await mountMenus( addNewData( { menu: { ...addNewData().menu, useLocation: 'footer' } } ) );
		await wrapper.find( '#menu-name' ).setValue( 'For the footer' );
		await clickSave( wrapper );
		await settle();
		expect( api.calls[ 0 ].payload.useLocation ).toBe( 'footer' );
	} );
} );
