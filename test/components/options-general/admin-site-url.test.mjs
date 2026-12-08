/** @jest-environment jsdom */
// General Settings' Admin Address (URL): the detached admin's address, a single site's setting.
// The page shows the row when the data has `admin_site_url` (WordPress leaves it out on a
// network, where it is a network setting) and sends it when changed; an error from the save is
// shown on its row as the other address fields show theirs.
import { afterEach, beforeEach, expect, test } from '@jest/globals';
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from './data.mjs';
import { fillContracts, resetContracts } from '../../helpers/contracts-table.mjs';
import * as api from '../../helpers/api-stub.mjs';
import { contracts } from '../../helpers/contracts-instance-stub.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

const LOCKED = 'This address is set in the site configuration file and cannot be changed here.';

/** Settings data as wp-admin/v1/settings/general returns it on a single site. */
const settingsData = ( overrides = {} ) => ( {
	blogname: 'My Site',
	blogdescription: 'Just another site',
	site_icon: { id: 0, url: '', alt: '' },
	siteurl: 'http://localhost:8891',
	home: 'http://localhost:8891',
	admin_site_url: 'http://localhost:8892',
	new_admin_email: 'admin@example.org',
	pending_admin_email: '',
	users_can_register: false,
	default_role: 'subscriber',
	WPLANG: '',
	timezone_string: 'Europe/Lisbon',
	gmt_offset: 0,
	date_format: 'F j, Y',
	time_format: 'g:i a',
	start_of_week: 1,
	unshown: [],
	choices: {
		roles: [ { value: 'subscriber', label: 'Subscriber' } ],
		languages: [ { value: '', label: 'English (United States)', lang: 'en', installed: true } ],
		languagesComplete: true,
		languageSelector: false,
		timezones: [ { group: 'Europe', options: [ { value: 'Europe/Lisbon', label: 'Lisbon' } ] } ],
		dateFormats: [ { value: 'F j, Y', example: 'November 17, 2026' } ],
		timeFormats: [ { value: 'g:i a', example: '10:00 am' } ],
		weekdays: [ 'Sunday', 'Monday' ].map( ( label, value ) => ( { value, label } ) ),
	},
	preview: {
		dateFormat: 'November 17, 2026',
		timeFormat: '10:00 am',
		utcTime: { format: 'Universal time is %s.', value: '2026-11-17 10:00:00' },
		localTime: { format: 'Local time is %s.', value: '2026-11-17 10:00:00' },
		timezoneAbbr: 'WET',
		dstNotice: [],
	},
	locked: [],
	multisite: false,
	legacySections: { sections: [], scripts: [], styles: [] },
	...overrides,
} );

beforeEach( async () => {
	api.reset();
	contracts.configure( { replacements: {}, slots: {} } );
	await fillContracts( [ 'options-general', 'form-table', 'settings-field' ] );
} );

afterEach( () => resetContracts() );

async function generalPage( data ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/options-general', data, page: { path: 'options-general.php', title: 'General Settings' } } ) }, {
		provide: { notices: { add: () => 'n1' }, pageState: { setDirty: () => {}, isDirty: () => false } },
	} );
	await settle();
	expect( wrapper.find( '#blogname' ).exists() ).toBe( true );
	return wrapper;
}

const DESCRIPTION = 'Enter the address of the WordPress admin: its scheme and host, with no path. If a wrong address keeps you out of the admin, set the right one with WP-CLI: wp option update admin_site_url https://admin.example.com';

test( 'the Admin Address row follows Site Address, with its value and description', async () => {
	const wrapper = await generalPage( settingsData() );
	const input = wrapper.find( '#admin_site_url' );
	expect( input.exists() ).toBe( true );
	expect( input.attributes( 'type' ) ).toBe( 'url' );
	expect( input.attributes( 'name' ) ).toBe( 'admin_site_url' );
	expect( input.element.value ).toBe( 'http://localhost:8892' );
	expect( wrapper.find( 'label[for="admin_site_url"]' ).text() ).toBe( 'Admin Address (URL)' );
	expect( wrapper.find( '#admin_site_url-description' ).text() ).toBe( DESCRIPTION );
	expect( wrapper.find( '#admin_site_url-description code' ).text() ).toBe( 'wp option update admin_site_url https://admin.example.com' );
	expect( input.attributes( 'aria-describedby' ) ).toBe( 'admin_site_url-description' );
	const ids = wrapper.findAll( 'input[type="url"]' ).map( ( el ) => el.attributes( 'id' ) );
	expect( ids ).toEqual( [ 'siteurl', 'home', 'admin_site_url' ] );
} );

test( 'without admin_site_url in the data there is no row', async () => {
	const data = settingsData();
	delete data.admin_site_url;
	const wrapper = await generalPage( data );
	expect( wrapper.find( '#admin_site_url' ).exists() ).toBe( false );
} );

test( 'a changed Admin Address is sent', async () => {
	api.respondWith( async () => ( { ...settingsData( { admin_site_url: 'https://admin.example.org' } ), notices: [] } ) );
	const wrapper = await generalPage( settingsData() );
	await wrapper.find( '#admin_site_url' ).setValue( 'https://admin.example.org' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( api.calls[ 0 ].payload ).toEqual( { admin_site_url: 'https://admin.example.org' } );
} );

test( 'a refused Admin Address shows the error on its row and keeps the input', async () => {
	const message = 'The Admin Address you entered did not appear to be a valid URL. Please enter a valid URL.';
	api.respondWith( async () => {
		const error = new Error( message );
		error.status = 400;
		error.code = 'admin_settings_errors';
		error.data = { status: 400, errors: [ { setting: 'admin_site_url', code: 'invalid_admin_site_url', message, type: 'error', field: 'admin_site_url' } ], settings: settingsData() };
		throw error;
	} );
	const wrapper = await generalPage( settingsData() );
	await wrapper.find( '#admin_site_url' ).setValue( 'admin.example.org' );
	await wrapper.find( 'form' ).trigger( 'submit' );
	await settle();
	expect( wrapper.text() ).toContain( message );
	expect( wrapper.find( '#admin_site_url' ).element.value ).toBe( 'admin.example.org' );
} );
