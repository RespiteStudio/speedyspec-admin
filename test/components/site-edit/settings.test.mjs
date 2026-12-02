/** @jest-environment jsdom */
// Edit Site's Settings tab (core/site-settings), as wp-admin/network/site-settings.php prints it
// (:96-206): the tab strip, the message of update=updated, one row per option (an input with
// all-options and ltr, a textarea, the disabled SERIALIZED DATA input, the main site's code),
// the Site Upload Space Quota, what plugins print on wpmueditblogaction as table rows with the
// note, Save Changes; the request it posts and the answer it follows, a failed answer, the refusal.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import * as api from '../../helpers/api-stub.mjs';
import { resetContracts } from '../../helpers/contracts-table.mjs';
import { ID, SETTINGS_ROUTE, apiError, host, loadContracts, mountPage, settingsData, settle } from './data.mjs';

const stopNavigation = ( event ) => event.preventDefault();
const bodyClass = document.body.className;
const location = { origin: 'http://localhost', pathname: '/wp-admin/network/site-settings.php', search: `?id=${ ID }` };
const mount = ( data = settingsData(), record = host( location ) ) => mountPage( 'core/site-settings', data, record );
const posts = () => api.calls.filter( ( call ) => call.method === 'POST' );

beforeEach( async () => {
	document.addEventListener( 'click', stopNavigation );
	api.reset();
	await loadContracts();
	jest.spyOn( console, 'warn' ).mockImplementation( () => {} );
} );
afterEach( () => {
	document.removeEventListener( 'click', stopNavigation );
	document.body.className = bodyClass;
	document.body.innerHTML = '';
	delete window.__detachedFixture;
	delete window.__ran;
	jest.restoreAllMocks();
	resetContracts();
} );

test( 'page from data: every option row in order with its field, the quota, Save Changes; Settings current; the body class', async () => {
	const wrapper = await mount();
	expect( wrapper.find( 'nav.nav-tab-wrapper a.nav-tab-active' ).attributes( 'id' ) ).toBe( 'site-settings' );
	const rows = wrapper.findAll( 'table.form-table tr.form-field' );
	expect( rows.map( ( row ) => [ row.find( 'th label' ).text(), row.find( 'th label' ).attributes( 'for' ), row.find( 'th label' ).classes() ] ) ).toEqual( [
		[ 'siteurl', 'siteurl', [ 'code' ] ],
		[ 'blogname', 'blogname', [ 'code' ] ],
		[ 'detached_lines', 'detached_lines', [ 'code' ] ],
		[ 'cron', 'cron', [ 'code' ] ],
	] );
	const siteurl = wrapper.find( 'input#siteurl' );
	expect( [ siteurl.attributes( 'name' ), siteurl.attributes( 'type' ), siteurl.attributes( 'size' ), siteurl.classes(), siteurl.element.value ] ).toEqual( [ 'option[siteurl]', 'text', '40', [ 'all-options', 'ltr' ], 'http://localhost:8891/detached-s-0e7e5e57-edit' ] );
	expect( wrapper.find( 'input#blogname' ).classes() ).toEqual( [ 'all-options' ] );
	const lines = wrapper.find( 'textarea#detached_lines' );
	expect( [ lines.attributes( 'name' ), lines.attributes( 'rows' ), lines.attributes( 'cols' ), lines.element.value ] ).toEqual( [ 'option[detached_lines]', '5', '40', 'one &amp;\ntwo' ] );
	const cron = wrapper.find( 'input#cron' );
	expect( [ cron.element.disabled, cron.element.value, cron.classes() ] ).toEqual( [ true, 'SERIALIZED DATA', [ 'all-options', 'disabled' ] ] );
	const quota = wrapper.find( 'input#blog-upload-space-number' );
	expect( [ quota.attributes( 'name' ), quota.attributes( 'type' ), quota.attributes( 'aria-describedby' ) ] ).toEqual( [ 'option[blog_upload_space]', 'number', 'blog-upload-space-desc' ] );
	expect( wrapper.find( 'label[for="blog-upload-space-number"]' ).text() ).toBe( 'Site Upload Space Quota' );
	expect( wrapper.find( '#blog-upload-space-desc' ).text().replace( /\s+/g, ' ' ) ).toBe( 'Size in megabytes MB (Leave blank for network default)' );
	expect( wrapper.find( 'input#submit' ).element.value ).toBe( 'Save Changes' );
	expect( document.body.classList.contains( 'site-settings-php' ) ).toBe( true );
} );

test( 'page from data: the main site\'s siteurl and home in a code, not posted; names and values are text', async () => {
	const wrapper = await mount( settingsData( {
		options: [
			{ name: 'siteurl', kind: 'code', value: 'http://localhost:8891', ltr: true },
			{ name: 'detached_payload', kind: 'text', value: '<img src=x onerror="window.__ran=1">{{ 7*7 }}', ltr: false },
		],
		quota: null,
	} ) );
	expect( wrapper.find( 'tr.form-field td code' ).text() ).toBe( 'http://localhost:8891' );
	expect( wrapper.find( 'input#siteurl' ).exists() ).toBe( false );
	expect( wrapper.find( 'input#detached_payload' ).element.value ).toBe( '<img src=x onerror="window.__ran=1">{{ 7*7 }}' );
	expect( wrapper.find( 'table img' ).exists() ).toBe( false );
	expect( wrapper.find( '#blog-upload-space-number' ).exists() ).toBe( false );
} );

test( 'posts the request: the classic form\'s option fields with the typed values, no read-only or code row; follows the answer', async () => {
	const record = host( location );
	const answer = { redirect: `network/site-settings.php?update=updated&id=${ ID }`, location: null };
	api.respondWith( async () => answer );
	const wrapper = await mount( settingsData(), record );
	await wrapper.find( 'input#blogname' ).setValue( 'Renamed' );
	await wrapper.find( 'input#blog-upload-space-number' ).setValue( '12' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( posts() ).toEqual( [ { method: 'POST', route: SETTINGS_ROUTE, payload: { option: {
		siteurl: 'http://localhost:8891/detached-s-0e7e5e57-edit',
		blogname: 'Renamed',
		detached_lines: 'one &amp;\r\ntwo',
		blog_upload_space: '12',
	} } } ] );
	expect( Object.keys( posts()[ 0 ].payload.option ) ).toEqual( [ 'siteurl', 'blogname', 'detached_lines', 'blog_upload_space' ] );
	expect( record.followed.map( ( args ) => args[ 0 ] ) ).toEqual( [ answer ] );
} );

test( 'a failed answer: a focused page notice with WordPress\'s message; the typed values stay', async () => {
	const record = host( location );
	api.respondWith( async () => {
		throw apiError( 'Fixture failure of POST network/sites/9/options.' );
	} );
	const wrapper = await mount( settingsData(), record );
	await wrapper.find( 'input#blogname' ).setValue( 'Typed' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( record.notices.map( ( notice ) => [ notice.type, notice.message ] ) ).toEqual( [ [ 'error', 'Fixture failure of POST network/sites/9/options.' ] ] );
	expect( wrapper.find( 'input#blogname' ).element.value ).toBe( 'Typed' );
	expect( record.followed ).toEqual( [] );
} );

test( 'the message of update=updated and new data: classic\'s text; the stored values come back', async () => {
	const wrapper = await mount();
	await wrapper.find( 'input#blogname' ).setValue( 'Typed' );
	await wrapper.showData( settingsData( { message: { type: 'success', text: 'Site options updated.' } } ) );
	expect( wrapper.find( '#message p' ).text() ).toBe( 'Site options updated.' );
	expect( wrapper.find( 'input#blogname' ).element.value ).toBe( 'Detached 0e7e5e57 edit' );
} );

test( 'plugin fields: the rows wpmueditblogaction prints are rows of the table and run their script, with the note', async () => {
	const wrapper = await mount( settingsData( {
		formHtml: '<tr class="detached-fixture-wpmueditblogaction"><th>Fixture</th><td>Fixture wpmueditblogaction<script>window.__detachedFixture = true;</script></td></tr>',
		formNote: 'This screen does not save the fields plugins add to this form.',
	} ) );
	await settle();
	expect( wrapper.find( 'table.form-table tbody.wp-admin-legacy-html tr.detached-fixture-wpmueditblogaction td' ).exists() ).toBe( true );
	expect( window.__detachedFixture ).toBe( true );
	expect( wrapper.find( 'form .wp-admin-plugin-note' ).text() ).toBe( 'This screen does not save the fields plugins add to this form.' );
} );

test( 'the refusal: the classic screen\'s text instead of the form', async () => {
	const wrapper = await mount( { refusal: { status: 400, heading: null, message: 'Invalid site ID.' }, title: 'Edit Site' } );
	expect( wrapper.find( '.wp-admin-site-settings-error p' ).text() ).toBe( 'Invalid site ID.' );
	expect( wrapper.find( 'form' ).exists() ).toBe( false );
} );
