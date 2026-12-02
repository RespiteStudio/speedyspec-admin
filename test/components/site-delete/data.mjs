// What wp_admin_get_site_delete() answers (wp-includes/admin/site-delete-page.php), built for
// Delete Site's component tests, and the page mounted the way the router mounts it. A test passes
// what differs.
import { h, shallowRef } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const ROUTE = 'wp-admin/v1/site-deletion';

/** The form, on site `localhost:8891/detached-s-0e7e5e57-delete/` of the network "Detached Network". */
export const formData = ( over = {} ) => ( {
	refusal: null,
	title: 'Delete Site',
	bodyClasses: [ 'ms-delete-site-php' ],
	outcome: null,
	intro: 'If you do not want to use your Detached Network site any more, you can delete it using the form below. When you click <strong>Delete My Site Permanently</strong> you will be sent an email with a link in it. Click on this link to delete your site.',
	remember: 'Remember, once deleted your site cannot be restored.',
	confirmLabel: 'I\'m sure I want to permanently delete my site, and I am aware I can never get it back or use localhost:8891/detached-s-0e7e5e57-delete/ again.',
	button: 'Delete My Site Permanently',
	sent: false,
	request: { method: 'POST', route: ROUTE },
	...over,
} );

/** The email's link: the site deleted, or (`deleted` false) the stale link. */
export const outcomeData = ( deleted = true, over = {} ) => ( {
	refusal: null,
	title: 'Delete Site',
	bodyClasses: [ 'ms-delete-site-php' ],
	outcome: deleted
		? { deleted: true, markup: 'Thank you for using Detached Network, your site has been deleted. Happy trails to you until we meet again.' }
		: { deleted: false, markup: 'Sorry, the link you clicked is stale. Please select another option.' },
	...over,
} );

/** What the route answers once the email is sent. */
export const SENT = { sent: true, markup: 'Thank you. Please check your email for a link to confirm your action. Your site will not be deleted until this link is clicked.' };

export const loadContracts = () => fillContracts( [ 'site-delete' ] );

/** A host that records what the page gives it: notices, speech, the router's targets and the frame's titles. */
export function host( location = { origin: 'http://localhost', pathname: '/sites/9/wp-admin/ms-delete-site.php', search: '' } ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [] };
	record.provide = {
		notices: { add: ( notice ) => record.notices.push( notice ) },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url ) => record.navigated.push( url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: location,
	};
	return record;
}

/** Mounts Delete Site (`core/site-delete`) with `data`. */
export async function mountDelete( data = formData(), record = host() ) {
	const shown = shallowRef( data );
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/site-delete', data: shown.value, page: { path: 'ms-delete-site.php', title: 'Delete Site' } } ) }, {
		provide: record.provide,
	} );
	await settle();
	wrapper.record = record;
	// The router reads the page again: new data.
	wrapper.showData = async ( next ) => {
		shown.value = next;
		await settle();
	};
	return wrapper;
}

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure' ) => Object.assign( new Error( message ), { status, code } );
