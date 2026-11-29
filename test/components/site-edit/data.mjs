// What wp_admin_get_site_info() and wp_admin_get_site_settings() answer
// (wp-includes/admin/site-edit-page.php), built for Edit Site's component tests, and the pages
// mounted the way the router mounts them. A test passes what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const ID = 9;
export const INFO_ROUTE = `wp-admin/v1/network/sites/${ ID }?context=network`;
export const SETTINGS_ROUTE = `wp-admin/v1/network/sites/${ ID }/options?context=network`;

/** The tab strip of a subsite, with `selected` current; Users and Themes not native. */
export const navData = ( selected = 'site-info', over = {} ) => ( {
	title: 'Edit Site: Detached 0e7e5e57 edit',
	actions: [
		{ label: 'Visit', href: 'http://localhost:8891/detached-s-0e7e5e57-edit/' },
		{ label: 'Dashboard', href: 'http://localhost:8891/detached-s-0e7e5e57-edit/wp-admin/' },
	],
	tabs: [
		{ id: 'site-info', label: 'Info', path: `network/site-info.php?id=${ ID }`, current: selected === 'site-info', native: true },
		{ id: 'site-users', label: 'Users', path: `network/site-users.php?id=${ ID }`, current: selected === 'site-users', native: false },
		{ id: 'site-themes', label: 'Themes', path: `network/site-themes.php?id=${ ID }`, current: selected === 'site-themes', native: false },
		{ id: 'site-settings', label: 'Settings', path: `network/site-settings.php?id=${ ID }`, current: selected === 'site-settings', native: true },
	],
	...over,
} );

const attribute = ( name, label, checked = false, disabled = false ) => ( { name, label, checked, disabled } );

/** Info of a subsite, public. */
export const infoData = ( over = {} ) => ( {
	refusal: null,
	title: 'Edit Site: Detached 0e7e5e57 edit',
	heading: { title: 'Edit Site: Detached 0e7e5e57 edit' },
	bodyClasses: [ 'site-info-php' ],
	nav: navData( 'site-info' ),
	message: null,
	url: { editable: true, value: 'http://localhost:8891/detached-s-0e7e5e57-edit/' },
	registered: '2026-01-02 03:04:05',
	lastUpdated: '2026-02-03 04:05:06',
	attributes: [
		attribute( 'public', 'Public', true ),
		attribute( 'archived', 'Archived' ),
		attribute( 'spam', 'Spam' ),
		attribute( 'deleted', 'Flagged for Deletion' ),
		attribute( 'mature', 'Mature' ),
	],
	formHtml: null,
	formNote: null,
	request: { method: 'POST', route: INFO_ROUTE },
	...over,
} );

/** Settings of a subsite: an input, a textarea, a serialized row, the quota. */
export const settingsData = ( over = {} ) => ( {
	refusal: null,
	title: 'Edit Site: Detached 0e7e5e57 edit',
	heading: { title: 'Edit Site: Detached 0e7e5e57 edit' },
	bodyClasses: [ 'site-settings-php' ],
	nav: navData( 'site-settings' ),
	message: null,
	options: [
		{ name: 'siteurl', kind: 'text', value: 'http://localhost:8891/detached-s-0e7e5e57-edit', ltr: true },
		{ name: 'blogname', kind: 'text', value: 'Detached 0e7e5e57 edit', ltr: false },
		{ name: 'detached_lines', kind: 'textarea', value: 'one &amp;\ntwo', ltr: false },
		{ name: 'cron', kind: 'readonly', value: 'SERIALIZED DATA', ltr: false },
	],
	quota: { value: '', label: 'Site Upload Space Quota', unit: 'Size in megabytes', description: 'MB (Leave blank for network default)' },
	formHtml: null,
	formNote: null,
	request: { method: 'POST', route: SETTINGS_ROUTE },
	...over,
} );

export const loadContracts = () => fillContracts( [ 'site-info', 'site-settings', 'site-edit-nav' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/site-info.php', search: `?id=${ ID }` } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url ) => record.navigated.push( url ),
			follow: async ( ...args ) => record.followed.push( args ),
			refresh: async () => {},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
	};
	return record;
}

/**
 * Mounts an Edit Site page (`core/site-info` or `core/site-settings`) with `data`.
 * `wrapper.showData( next )` gives the page new data, as the router does when it reads it again.
 */
export async function mountPage( id, data, record = host() ) {
	const shown = shallowRef( data );
	const path = id === 'core/site-info' ? `network/site-info.php?id=${ ID }` : `network/site-settings.php?id=${ ID }`;
	const wrapper = mountPart( { render: () => h( Contracted, { id, data: shown.value, page: { path, title: 'Edit Site' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	wrapper.showData = async ( next ) => {
		shown.value = next;
		await settle();
	};
	return wrapper;
}

/** Mounts the tab strip (`core/site-edit-nav`) alone. */
export async function mountNav( nav, record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-edit-nav', nav } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code, data: { status } } );
