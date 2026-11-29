// What wp_admin_get_revisions() and the `wp-admin/v1/revisions` routes answer
// (wp-includes/admin/revision-page.php, revision-actions.php,
// WP_REST_Admin_Revisions_Controller), built for Compare Revisions' component tests, and the page
// mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const DIFFS = 'wp-admin/v1/revisions/diffs';
export const restoreRoute = ( id ) => `wp-admin/v1/revisions/${ id }/restore`;

/** The page's labels (_wp_admin_revisions_labels()). */
export const labels = () => ( {
	previous: 'Previous',
	next: 'Next',
	selectRevision: 'Select a revision',
	sliderHelp: 'Change revision by using the left and right arrow keys',
	compareTwo: 'Compare any two revisions',
	restoreRevision: 'Restore This Revision',
	restoreAutosave: 'Restore This Autosave',
	current: 'Current Revision',
	currentBy: 'Current Revision by %s',
	revisionBy: 'Revision by %s',
	autosaveBy: 'Autosave by %s',
	from: 'From:',
	to: 'To:',
	noPrevious: 'No previous revision.',
	loadFailed: 'Sorry, something went wrong. The requested comparison could not be loaded.',
	loadError: 'An error occurred while loading the comparison. Please refresh the page and try again.',
	identical: 'These revisions are identical.',
	goToEditor: '← Go to editor',
} );

/** A revision of revisionData (wp_prepare_revisions_for_js(), with `restore` and the avatar URLs). */
export const revision = ( id, over = {} ) => ( {
	id,
	title: 'Hello',
	author: { id: 7, name: 'Ada Admin', avatar: `http://localhost/avatar/7?s=32`, avatar2x: `http://localhost/avatar/7?s=64` },
	date: `Nov 2${ id % 10 }, 2026 @ 10:00`,
	dateShort: `2${ id % 10 } Nov 2026 @ 10:00`,
	timeAgo: `${ id } mins ago`,
	autosave: false,
	current: false,
	restore: { method: 'POST', route: `revisions/${ id }/restore` },
	...over,
} );

/** The revisions 11 to 14, oldest first; 14 is the current one (no restore). */
export const revisionData = () => [
	revision( 11 ),
	revision( 12 ),
	revision( 13 ),
	revision( 14, { current: true, restore: null } ),
];

/** A changed field's diff, as wp_text_diff() prints it. */
export const changedDiff = ( from, to ) => `<table class='diff is-split-view'>\n<thead><tr class='diff-sub-title'>\n\t<th>Removed</th>\n\t<th>Added</th>\n</tr>\n</thead>\n<tbody>\n<tr><td class='diff-deletedline'><span aria-hidden='true' class='dashicons dashicons-minus'></span><span class='screen-reader-text'>Deleted: </span>${ from }</td><td class='diff-addedline'><span aria-hidden='true' class='dashicons dashicons-plus'></span><span class='screen-reader-text'>Added: </span>${ to }</td></tr>\n</tbody>\n</table>`;

/** The title's diff when it did not change (wp_get_revision_ui_diff()'s fallback). */
export const sameTitleDiff = ( title = 'Hello' ) => `<table class="diff"><colgroup><col class="content diffsplit left"><col class="content diffsplit middle"><col class="content diffsplit right"></colgroup><tbody><tr><td>${ title }</td><td></td><td>${ title }</td></tr></tbody></table>`;

/** The fields of a pair: the unchanged title and the changed content. */
export const fields = ( from, to, { legacy = false } = {} ) => [
	{ id: 'post_title', name: 'Title', diff: sameTitleDiff(), legacy },
	{ id: 'post_content', name: 'Content', diff: changedDiff( `Content ${ from }`, `Content ${ to }` ), legacy },
];

/** One answer of the diffs route for `key` ('a:b'). */
export const diff = ( key, over = {} ) => {
	const [ from, to ] = key.split( ':' );
	return { id: key, fields: fields( from, to ), ...over };
};

/** The page's settings. `over` replaces any of its keys. */
export const settings = ( over = {} ) => ( {
	postId: 5,
	nonce: 'abc',
	revisionData: revisionData(),
	to: 14,
	from: 13,
	diffData: [ diff( '13:14' ) ],
	baseUrl: '/wp-admin/revision.php',
	compareTwoMode: 0,
	revisionIds: [ 11, 12, 13, 14 ],
	...over,
} );

/** The page's data. `over` replaces any of its keys. */
export const revisionsData = ( over = {} ) => ( {
	title: 'Revisions',
	bodyClasses: [ 'revision-php' ],
	menuCurrent: 'edit.php',
	heading: { title: 'Compare Revisions of “%s”', postTitle: 'Hello', editPath: 'post.php?post=5&action=edit' },
	returnLabel: '← Go to editor',
	locked: false,
	settings: settings(),
	labels: labels(),
	...over,
} );

/** An API error, as runtime/api.js throws it. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null ) => Object.assign( new Error( message ), { status, code, data, headers: { get: () => null } } );

/** The `compare[]` keys a diffs request asked for. */
export const compared = ( call ) => ( Array.isArray( call?.payload ) ? call.payload.filter( ( [ name ] ) => name === 'compare[]' ).map( ( [ , value ] ) => value ) : [] );

/** Answers every diffs request with each pair asked for, and records the calls. */
export const answerDiffs = ( method, route, payload ) => ( route === DIFFS ? compared( { payload } ).map( ( key ) => diff( key ) ) : {} );

export const loadContracts = () => fillContracts( [ 'revisions' ] );

/** A host that records what the page gives it: notices, speech, the router's addresses and targets, the frame's titles. */
export function host( { setAddress = true } = {} ) {
	const record = { notices: [], spoken: [], followed: [], navigated: [], addresses: [], titles: [], handler: null, removed: 0 };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		speak: ( message ) => record.spoken.push( message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {},
			...( setAddress ? { setAddress: ( url, options ) => {
				record.addresses.push( options?.replace ? [ url, 'replace' ] : url );
				return true;
			} } : {} ),
		},
		pageState: {
			onAddress: ( handler ) => {
				record.handler = handler;
				return () => {
					record.removed++;
				};
			},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/revision.php', search: '?revision=14' },
	};
	return record;
}

/** Mounts Compare Revisions (`core/revisions`) with `data`. */
export async function mountRevisions( data = revisionsData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/revisions', data, page: { path: 'revision.php?revision=14', title: 'Revisions' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** An answer the test lets through when it wants: `{ promise, resolve, reject }`. */
export function deferred() {
	let resolve;
	let reject;
	const promise = new Promise( ( ok, fail ) => {
		resolve = ok;
		reject = fail;
	} );
	return { promise, resolve, reject };
}
