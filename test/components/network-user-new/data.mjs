// What wp_admin_get_network_user_new() answers (wp-includes/admin/network-user-new-page.php),
// built for the network Add User's component tests, and the page mounted the way the router
// mounts it. A test passes what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const ROUTE = 'wp-admin/v1/network/users?context=network';

/** Add User of the network admin, as a super admin. */
export const userNewData = ( over = {} ) => ( {
	refusal: null,
	title: 'Add User',
	bodyClasses: [ 'user-new-php' ],
	message: null,
	required: {
		message: '<span class="required-field-message">Required fields are marked <span class="required">*</span></span>',
		indicator: '<span class="required">*</span>',
	},
	fields: [
		{ id: 'username', name: 'user[username]', label: 'Username', type: 'text', maxlength: 60 },
		{ id: 'email', name: 'user[email]', label: 'Email', type: 'email', maxlength: null },
	],
	text: 'A password reset link will be sent to the user via email.',
	formHtml: null,
	formNote: null,
	button: 'Add User',
	request: { method: 'POST', route: ROUTE },
	...over,
} );

export const loadContracts = () => fillContracts( [ 'network-user-new' ] );

/** A host that records what the page gives it: notices, speech and the router's targets. */
export function host( location = { origin: 'http://localhost', pathname: '/wp-admin/network/user-new.php', search: '' } ) {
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
 * Mounts Add User (`core/network-user-new`) with `data`. `wrapper.showData( next )` gives the page
 * new data, as the router does when it reads the page again.
 */
export async function mountUserNew( data = userNewData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/network-user-new', data: shown.value, page: { path: 'network/user-new.php', title: 'Add User' } } ) }, {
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

/** A refused Add User, as WordPress answers it (form_error()): every error and the field each names. */
export const formErrors = ( errors ) => apiError( errors[ 0 ].message, 400, errors[ 0 ].code, { field: errors[ 0 ].field, errors } );
