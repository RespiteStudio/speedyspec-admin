/** @jest-environment jsdom */
// My Sites' Save Changes: it posts the chosen site (`POST wp-admin/v1/my-sites/primary`,
// `{ blog }`), shows the answer's "Settings saved." notice and the page it gives back; a refusal
// (a site the user is not a member of, one that does not exist) says WordPress's text in a page
// notice and keeps the choice; nothing more is posted while a save runs; without a select (one
// site, Save shown for a plugin) it posts nothing and reads the page again, as classic reloads.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { PRIMARY, apiError, deferred, loadContracts, mountMySites, mySitesData, savedAnswer, settle, site } from './data.mjs';

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	jest.restoreAllMocks();
	resetContracts();
} );

const select = ( wrapper ) => wrapper.find( 'select#primary_blog' );
const save = async ( wrapper ) => {
	await wrapper.find( 'form#myblogs' ).trigger( 'submit' );
	await settle();
};

test( 'Save Changes posts the chosen site and shows "Settings saved." and the page WordPress gives back', async () => {
	api.respondWith( async () => savedAnswer( 3 ) );
	const wrapper = await mountMySites();
	await select( wrapper ).setValue( '3' );
	await save( wrapper );
	expect( api.calls ).toEqual( [ { method: 'POST', route: PRIMARY, payload: { blog: 3 } } ] );
	expect( wrapper.record.notices ).toEqual( [ { type: 'success', message: 'Settings saved.', markup: '<strong>Settings saved.</strong>', dismissible: true, scope: 'page' } ] );
	expect( select( wrapper ).element.value ).toBe( '3' );
	expect( wrapper.record.saved ).toEqual( [ savedAnswer( 3 ) ] );
} );

test( 'the page the answer gives replaces the one shown: a site WordPress no longer lists goes', async () => {
	const answer = savedAnswer( 2 );
	answer.data.sites = [ site( 1 ), site( 2 ) ];
	api.respondWith( async () => answer );
	const wrapper = await mountMySites();
	await save( wrapper );
	expect( wrapper.findAll( 'ul.my-sites > li h2' ).map( ( node ) => node.text() ) ).toEqual( [ 'Site 1', 'Site 2' ] );
} );

test( 'a refused save says WordPress\'s text in a page notice, and keeps the choice', async () => {
	api.respondWith( async () => {
		throw apiError( 'Sorry, you are not allowed to do that.', 403, 'admin_primary_blog_not_member' );
	} );
	const wrapper = await mountMySites();
	await select( wrapper ).setValue( '3' );
	await save( wrapper );
	expect( wrapper.record.notices ).toEqual( [ { type: 'error', message: 'Sorry, you are not allowed to do that.', dismissible: true, scope: 'page' } ] );
	expect( wrapper.record.spoken ).toEqual( [ 'Sorry, you are not allowed to do that.' ] );
	expect( select( wrapper ).element.value ).toBe( '3' );
	expect( wrapper.find( 'input#submit' ).element.disabled ).toBe( false );
	expect( wrapper.record.saved ).toEqual( [] );
} );

test( 'a site that does not exist: classic\'s text', async () => {
	api.respondWith( async () => {
		throw apiError( 'The primary site you chose does not exist.', 400, 'admin_primary_blog_invalid' );
	} );
	const wrapper = await mountMySites();
	await save( wrapper );
	expect( wrapper.record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'The primary site you chose does not exist.' ] );
} );

test( 'WordPress cannot be reached: the admin site\'s text', async () => {
	api.respondWith( async () => {
		throw apiError( '', 0, 'admin_upstream_unreachable' );
	} );
	const wrapper = await mountMySites();
	await save( wrapper );
	expect( wrapper.record.notices.map( ( notice ) => notice.message ) ).toEqual( [ 'WordPress cannot be reached right now. Please try again in a moment.' ] );
} );

test( 'a second press while the save runs posts nothing more; Save Changes is disabled meanwhile', async () => {
	const pending = deferred();
	api.respondWith( () => pending.promise );
	const wrapper = await mountMySites();
	await save( wrapper );
	expect( wrapper.find( 'input#submit' ).element.disabled ).toBe( true );
	await save( wrapper );
	expect( api.calls ).toHaveLength( 1 );
	pending.resolve( savedAnswer( 2 ) );
	await settle();
	expect( wrapper.find( 'input#submit' ).element.disabled ).toBe( false );
} );

test( 'without a select (one site, Save shown for a plugin) it posts nothing and reads the page again', async () => {
	const wrapper = await mountMySites( mySitesData( {
		primary: { kind: 'text', options: [], selected: 1, label: 'Primary Site', text: 'http://localhost/' },
		sites: [ site( 1 ) ],
		globalHtml: '<p>Plugin</p>',
		note: true,
	} ) );
	await save( wrapper );
	expect( [ api.calls, wrapper.record.refreshed ] ).toEqual( [ [], 1 ] );
} );
