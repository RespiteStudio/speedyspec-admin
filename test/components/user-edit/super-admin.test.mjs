/** @jest-environment jsdom */
// The Super Admin row of the network admin's Edit User (core/user-edit/super-admin.js), as
// user-edit.php:494-504 prints it: `tr.user-super-admin-wrap` in the Name table, after the Role row
// and before First Name, from `data.superAdmin`; and the save, which posts `super_admin: '1'` only
// when the box is checked, on the route with the network context.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { editData, host, loadContracts, mountUserEdit, profileData, setMeter, settle, unsetMeter } from './data.mjs';

beforeEach( async () => {
	api.reset();
	setMeter( 4 );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
	unsetMeter();
	document.body.className = '';
	document.body.innerHTML = '';
} );

const LABEL = 'Grant this user super admin privileges for the Network.';

/** The network admin's Edit User of another user: no Role row, the Super Admin row. */
const networkEdit = ( superAdmin = { checked: false, label: LABEL } ) => editData( {
	context: 'network',
	heading: { title: 'Edit User Jane Roe', addNew: { label: 'Add User', path: 'network/user-new.php' } },
	name: { role: null, displayNames: [ 'jroe', 'Jane', 'Roe', 'Jane Roe', 'Roe Jane' ] },
	superAdmin,
	referer: 'network/users.php',
} );

const saves = () => api.calls.filter( ( call ) => call.method === 'POST' && /^wp-admin\/v1\/users\/\d+(\?|$)/.test( call.route ) );

test( 'row from data: tr.user-super-admin-wrap in the Name table after Username, before First Name; the box unchecked or checked as the data says', async () => {
	const wrapper = await mountUserEdit( networkEdit(), host( '/wp-admin/network/user-edit.php', '?user_id=9' ) );
	const rows = wrapper.findAll( 'form#your-profile table.form-table tr' ).map( ( tr ) => tr.classes()[ 0 ] );
	const at = rows.indexOf( 'user-super-admin-wrap' );
	expect( at ).toBeGreaterThan( -1 );
	expect( rows[ at - 1 ] ).toBe( 'user-user-login-wrap' );
	expect( rows[ at + 1 ] ).toBe( 'user-first-name-wrap' );
	expect( rows ).not.toContain( 'user-role-wrap' );

	const row = wrapper.find( 'tr.user-super-admin-wrap' );
	expect( row.find( 'th' ).text() ).toBe( 'Super Admin' );
	const box = row.find( 'td p label input#super_admin' );
	expect( box.attributes( 'type' ) ).toBe( 'checkbox' );
	expect( box.attributes( 'name' ) ).toBe( 'super_admin' );
	expect( box.element.checked ).toBe( false );
	expect( row.find( 'td p label' ).text() ).toBe( LABEL );
	// The heading's Add User stays in the network admin.
	expect( wrapper.find( 'a.page-title-action' ).attributes( 'href' ) ).toBe( '/wp-admin/network/user-new.php' );
	wrapper.unmount();

	const checked = await mountUserEdit( networkEdit( { checked: true, label: LABEL } ) );
	expect( checked.find( '#super_admin' ).element.checked ).toBe( true );
	checked.unmount();

	// Without the row's data (the site admin, one's own profile, a $super_admins global): no row.
	for ( const data of [ editData(), profileData( { context: 'network' } ), networkEdit( null ) ] ) {
		const none = await mountUserEdit( data );
		expect( none.find( 'tr.user-super-admin-wrap' ).exists() ).toBe( false );
		none.unmount();
	}
} );

test( 'posts the field: checked sends super_admin "1" on the network route; unchecked sends no field', async () => {
	api.respondWith( async () => ( { redirect: 'network/user-edit.php?user_id=9&updated=1', location: null } ) );
	const wrapper = await mountUserEdit( networkEdit(), host( '/wp-admin/network/user-edit.php', '?user_id=9' ) );
	await wrapper.find( '#super_admin' ).setValue( true );
	await wrapper.find( 'form#your-profile' ).trigger( 'submit' );
	await settle();
	expect( saves() ).toHaveLength( 1 );
	expect( saves()[ 0 ].route ).toBe( 'wp-admin/v1/users/9?context=network' );
	expect( saves()[ 0 ].payload.fields.super_admin ).toBe( '1' );
	expect( saves()[ 0 ].payload.screen ).toBe( 'user-edit' );
	expect( saves()[ 0 ].payload.fields ).not.toHaveProperty( 'role' );
	wrapper.unmount();

	api.reset();
	api.respondWith( async () => ( { redirect: 'network/user-edit.php?user_id=9&updated=1', location: null } ) );
	const granted = await mountUserEdit( networkEdit( { checked: true, label: LABEL } ) );
	await granted.find( '#super_admin' ).setValue( false );
	await granted.find( 'form#your-profile' ).trigger( 'submit' );
	await settle();
	expect( saves()[ 0 ].payload.fields ).not.toHaveProperty( 'super_admin' );
	granted.unmount();

	// No row, no field, whatever the values hold.
	api.reset();
	api.respondWith( async () => ( { redirect: 'user-edit.php?user_id=9&updated=1', location: null } ) );
	const site = await mountUserEdit( editData() );
	await site.find( 'form#your-profile' ).trigger( 'submit' );
	await settle();
	expect( saves()[ 0 ].route ).toBe( 'wp-admin/v1/users/9' );
	expect( saves()[ 0 ].payload.fields ).not.toHaveProperty( 'super_admin' );
} );
