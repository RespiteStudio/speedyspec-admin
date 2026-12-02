// What wp_admin_get_site_new() answers (wp-includes/admin/site-new-page.php), built for Add Site's
// component tests, and the page mounted the way the router mounts it. A test passes what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const ROUTE = 'wp-admin/v1/network/sites?context=network';

/** Add Site on a subdirectory network as a super admin, no language installed. */
export const siteNewData = ( over = {} ) => ( {
	refusal: null,
	title: 'Add Site',
	bodyClasses: [ 'site-new-php' ],
	message: null,
	required: {
		message: '<span class="required-field-message">Required fields are marked <span class="required">*</span></span>',
		indicator: '<span class="required">*</span>',
	},
	address: { prefix: 'localhost:8891/', suffix: null, description: 'Only lowercase letters (a-z), numbers, and hyphens are allowed.' },
	language: null,
	emailNotes: [
		'A new user will be created if the above email address is not in the database.',
		'The username and a link to set the password will be mailed to this email address.',
	],
	suggest: { enabled: true, type: 'search', field: 'user_email' },
	formHtml: null,
	formNote: null,
	request: { method: 'POST', route: ROUTE },
	...over,
} );

/** The Site Language select with de_DE installed (the `site_languages` fixture mode). */
export const languageData = ( over = {} ) => siteNewData( {
	language: {
		options: [
			{ value: '', label: 'English (United States)', installed: true },
			{ value: 'de_DE', label: 'Deutsch', installed: true },
		],
		selected: '',
		groups: null,
	},
	...over,
} );

export const SUGGESTIONS = [
	{ label: 'detachedu1 (detachedu1@example.org)', value: 'detachedu1@example.org' },
	{ label: 'detachedu2 (detachedu2@example.org)', value: 'detachedu2@example.org' },
];

export const loadContracts = () => fillContracts( [ 'site-new' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/site-new.php', search: '' } ) {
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
		userSuggestDelay: 0,
	};
	return record;
}

/**
 * Mounts Add Site (`core/site-new`) with `data`. `wrapper.showData( next )` gives the page new
 * data, as the router does when it reads the page again.
 */
export async function mountSiteNew( data = siteNewData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-new', data: shown.value, page: { path: 'network/site-new.php', title: 'Add Site' } } ) }, {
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

/** A refused Add Site, as WordPress answers it (form_error()): the classic text and its field. */
export const formError = ( code, message, field ) => apiError( message.replace( /<[^>]+>/g, '' ), 400, code, { field, errors: [ { code, message, field } ] } );
