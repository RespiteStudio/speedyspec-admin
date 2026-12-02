// What wp_admin_get_network_settings() answers (wp-includes/admin/network-settings-page.php),
// built for Network Settings' component tests, and the page mounted the way the router mounts
// it. A test passes what differs. Not a test file.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const SAVE_ROUTE = 'wp-admin/v1/network/settings?context=network';
export const CANCEL_ROUTE = 'wp-admin/v1/network/settings/admin-email?context=network';

/** A row, every key of _wp_admin_network_settings_field(). */
export const field = ( given ) => ( {
	name: null, id: null, label: null, type: null, value: null, description: null, descriptionHidden: false, text: null, options: null, min: null, input: null, notice: null,
	...given,
} );

const newSite = ( name, type, label, description, value = '' ) => field( { name, id: name, label, type, value, description } );

/** The four sections classic always shows, with the stored values `over` names. */
export function baseSections( { values = {}, notice = null } = {} ) {
	const v = ( name, fallback ) => ( Object.hasOwn( values, name ) ? values[ name ] : fallback );
	return [
		{
			id: 'wp-settings-section-operational-settings',
			title: 'Operational Settings',
			fields: [
				field( { name: 'site_name', id: 'site_name', label: 'Network Title', type: 'text', value: v( 'site_name', 'Detached Network' ) } ),
				field( {
					name: 'new_admin_email', id: 'admin_email', label: 'Network Admin Email', type: 'email', value: v( 'admin_email', 'network@example.org' ),
					description: 'This address is used for admin purposes. If you change this, an email will be sent to your new address to confirm it. <strong>The new address will not become active until confirmed.</strong>',
					notice,
				} ),
			],
		},
		{
			id: 'wp-settings-section-registration-settings',
			title: 'Registration Settings',
			fields: [
				field( {
					name: 'registration', id: 'registration', label: 'Allow new registrations', type: 'radio', value: v( 'registration', 'none' ),
					options: [
						{ value: 'none', label: 'Registration is disabled' },
						{ value: 'user', label: 'User accounts may be registered' },
						{ value: 'blog', label: 'Logged in users may register new sites' },
						{ value: 'all', label: 'Both sites and user accounts can be registered' },
					],
				} ),
				field( { name: 'registrationnotification', id: 'registrationnotification', label: 'Registration notification', type: 'checkbox', value: v( 'registrationnotification', true ), text: 'Send the network admin an email notification every time someone registers a site or user account' } ),
				field( { name: 'add_new_users', id: 'add_new_users', label: 'Add Users', type: 'checkbox', value: v( 'add_new_users', false ), text: 'Allow site administrators to add new users to their site via the "Users → Add User" page' } ),
				field( { name: 'illegal_names', id: 'illegal_names', label: 'Banned Names', type: 'text', value: v( 'illegal_names', 'www web root' ), description: 'Users are not allowed to register these sites. Separate names by spaces.' } ),
				field( { name: 'limited_email_domains', id: 'limited_email_domains', label: 'Limited Email Registrations', type: 'textarea', value: v( 'limited_email_domains', '' ), description: 'If you want to limit site registrations to certain domains. One domain per line.' } ),
				field( { name: 'banned_email_domains', id: 'banned_email_domains', label: 'Banned Email Domains', type: 'textarea', value: v( 'banned_email_domains', '' ), description: 'If you want to ban domains from site registrations. One domain per line.' } ),
			],
		},
		{
			id: 'wp-settings-section-new-site-settings',
			title: 'New Site Settings',
			fields: [
				newSite( 'welcome_email', 'textarea', 'Welcome Email', 'The welcome email sent to new site owners.', v( 'welcome_email', 'Howdy USERNAME' ) ),
				newSite( 'welcome_user_email', 'textarea', 'Welcome User Email', 'The welcome email sent to new users.', v( 'welcome_user_email', 'Howdy' ) ),
				newSite( 'first_post', 'textarea', 'First Post', 'The first post on a new site.', v( 'first_post', 'Welcome to %s.' ) ),
				newSite( 'first_page', 'textarea', 'First Page', 'The first page on a new site.', v( 'first_page', '' ) ),
				newSite( 'first_comment', 'textarea', 'First Comment', 'The first comment on a new site.', v( 'first_comment', '' ) ),
				newSite( 'first_comment_author', 'text', 'First Comment Author', 'The author of the first comment on a new site.', v( 'first_comment_author', '' ) ),
				newSite( 'first_comment_email', 'text', 'First Comment Email', 'The email address of the first comment author on a new site.', v( 'first_comment_email', '' ) ),
				newSite( 'first_comment_url', 'text', 'First Comment URL', 'The URL for the first comment on a new site.', v( 'first_comment_url', '' ) ),
			],
		},
		{
			id: 'wp-settings-section-upload-settings',
			title: 'Upload Settings',
			fields: [
				field( {
					name: 'upload_space_check_disabled', id: 'upload_space_check_disabled', label: 'Site upload space', type: 'checkbox', value: v( 'upload_space_check_disabled', true ),
					text: 'Limit total size of files uploaded to %s MB',
					input: field( { name: 'blog_upload_space', id: 'blog_upload_space', type: 'number', value: v( 'blog_upload_space', '100' ), min: 0, description: 'Size in megabytes', descriptionHidden: true } ),
				} ),
				field( { name: 'upload_filetypes', id: 'upload_filetypes', label: 'Upload file types', type: 'text', value: v( 'upload_filetypes', 'jpg jpeg png gif' ), description: 'Allowed file types. Separate types by spaces.' } ),
				field( { name: 'fileupload_maxk', id: 'fileupload_maxk', label: 'Max upload file size', type: 'number', value: v( 'fileupload_maxk', '1500' ), text: '%s KB', min: 0, description: 'Size in kilobytes', descriptionHidden: true } ),
			],
		},
	];
}

/** The Language section (with `language` in the data). */
export const languageSection = ( selected = '' ) => ( {
	id: 'wp-settings-section-language-settings',
	title: 'Language Settings',
	fields: [ field( { name: 'WPLANG', id: 'WPLANG', label: 'Default Language', type: 'language', value: selected } ) ],
} );

/** The Default Language select's data: English and Deutsch installed, Français offered. */
export const languageData = ( selected = '' ) => ( {
	options: [
		{ value: '', label: 'English (United States)', installed: true },
		{ value: 'de_DE', label: 'Deutsch', installed: true },
		{ value: 'fr_FR', label: 'Français', installed: false },
	],
	selected,
	groups: { installed: 'Installed', available: 'Available' },
} );

/** The Menu section. */
export const menuSection = ( checked = [] ) => ( {
	id: 'wp-settings-section-menu-settings',
	title: 'Menu Settings',
	fields: [ field( { name: 'menu_items', id: 'menu', label: 'Enable administration menus', type: 'menu', value: checked } ) ],
} );

/** Network Settings as a super admin sees it, the Menu section with Plugins unchecked. */
export const settingsData = ( over = {} ) => ( {
	context: 'network',
	refusal: null,
	title: 'Network Settings',
	bodyClasses: [ 'settings-php' ],
	messages: [],
	sections: [ ...baseSections(), menuSection() ],
	registrationNote: null,
	pendingEmail: null,
	language: null,
	menuItems: [ { key: 'plugins', label: 'Plugins' } ],
	pluginFieldsHtml: null,
	pluginFieldsNote: null,
	cancelLabel: 'Cancel request',
	saveRoute: 'network/settings?context=network',
	cancelRoute: 'network/settings/admin-email?context=network',
	...over,
} );

/** The pending change of the address, as the data gives it (the message and the row's notice). */
export function pendingData( email = 'new@example.org', over = {} ) {
	const code = '<code>' + email + '</code>';
	const notice = { type: 'info', markup: 'There is a pending change of the network admin email to ' + code + '.', dismissible: true, id: null, cancel: true };
	return settingsData( {
		messages: [ { type: 'info', markup: 'The network admin email address has not been updated yet. Please check the inbox at ' + code + ' for a confirmation email.', dismissible: false, id: null, cancel: true } ],
		sections: [ ...baseSections( { notice } ), menuSection() ],
		pendingEmail: email,
		...over,
	} );
}

export const loadContracts = () => fillContracts( [ 'network-settings' ] );

/** A host that records what the page gives it: notices, titles and the unsaved state. */
export function host() {
	const record = { notices: [], titles: [], dirty: [] };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		pageState: { setDirty: ( value ) => record.dirty.push( value ), isDirty: () => record.dirty.at( -1 ) ?? false },
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		speak: () => {},
	};
	return record;
}

/** Mounts Network Settings (`core/network-settings`) with `data`; `wrapper.showData( next )` gives new data. */
export async function mountSettings( data = settingsData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-settings', data: shown.value, page: { path: 'network/settings.php', title: 'Network Settings' } } ) }, {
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

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = {} ) => Object.assign( new Error( message ), { status, code, data: { status, ...data } } );

/** What a save posts when nothing was changed in settingsData(): every field shown. */
export const unchangedBody = () => ( {
	site_name: 'Detached Network',
	new_admin_email: 'network@example.org',
	registration: 'none',
	registrationnotification: true,
	add_new_users: false,
	illegal_names: 'www web root',
	limited_email_domains: '',
	banned_email_domains: '',
	welcome_email: 'Howdy USERNAME',
	welcome_user_email: 'Howdy',
	first_post: 'Welcome to %s.',
	first_page: '',
	first_comment: '',
	first_comment_author: '',
	first_comment_email: '',
	first_comment_url: '',
	upload_space_check_disabled: true,
	blog_upload_space: '100',
	upload_filetypes: 'jpg jpeg png gif',
	fileupload_maxk: '1500',
	menu_items: {},
} );
