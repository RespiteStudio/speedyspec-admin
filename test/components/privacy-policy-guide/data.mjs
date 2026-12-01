// What wp_admin_get_privacy_policy_guide() answers for the Privacy Policy Guide
// (wp-includes/admin/privacy-policy-guide-page.php), built for the guide's component tests, and the
// page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

/** Core's default content, cut short: a heading, a tutorial and a suggested text. */
export const GUIDE_HTML = '<div class="wp-suggested-text"><h2>Who we are</h2><p class="privacy-policy-tutorial">In this section you should note your site URL.</p><p><strong class="privacy-policy-tutorial">Suggested text: </strong>Our website address is: http://localhost:8889.</p></div>';

/** A suggested policy (one section). `over` replaces any of its keys. */
export function section( id, over = {} ) {
	const pluginName = over.pluginName ?? 'WordPress';
	return {
		id,
		pluginName,
		badge: null,
		removedNotice: null,
		policyHtml: '<h2>Comments</h2><p><strong class="privacy-policy-tutorial">Suggested text: </strong>When visitors leave comments we collect the data shown.</p><p class="privacy-policy-tutorial">A tutorial paragraph.</p>',
		copy: { label: 'Copy suggested policy text to clipboard', screenReaderText: 'Copy suggested policy text from ' + pluginName + '.' },
		...over,
	};
}

/** The tabs of the guide at the Privacy settings' tab. */
export const TABS = [
	{ label: 'Settings', path: 'options-privacy.php', current: false },
	{ label: 'Policy Guide', path: 'options-privacy.php?tab=policyguide', current: true },
];

/** The page's data. `over` replaces any of its keys. */
export const guideData = ( over = {} ) => ( {
	title: 'Privacy Policy Guide',
	heading: { title: 'Privacy' },
	bodyClasses: [ 'privacy-settings', 'privacy-policy-guide-php' ],
	tabs: TABS,
	guide: { html: GUIDE_HTML },
	sections: [ section( 1 ) ],
	keepClasses: [ 'privacy-policy-tutorial', 'wp-suggested-text' ],
	...over,
} );

export const loadContracts = () => fillContracts( [ 'privacy-policy-guide' ] );

/** A fake timer pair (`copyTimers`): `run()` fires what is due. */
export function fakeTimers() {
	const timers = { pending: new Map(), next: 1 };
	timers.setTimeout = ( fn, ms ) => {
		const id = timers.next++;
		timers.pending.set( id, { fn, ms } );
		return id;
	};
	timers.clearTimeout = ( id ) => timers.pending.delete( id );
	timers.run = () => {
		const due = [ ...timers.pending.entries() ];
		timers.pending.clear();
		for ( const [ , { fn } ] of due ) {
			fn();
		}
	};
	return timers;
}

/** The text of a Blob, through FileReader (jsdom's Blob may have no `text()`). */
export function readBlob( blob ) {
	if ( typeof blob === 'string' ) {
		return Promise.resolve( blob );
	}
	return new Promise( ( resolve, reject ) => {
		const reader = new FileReader();
		reader.onload = () => resolve( String( reader.result ) );
		reader.onerror = () => reject( reader.error );
		reader.readAsText( blob );
	} );
}

/** A ClipboardItem as the Clipboard API has it: its types, and each one's data. */
export class FakeClipboardItem {
	constructor( data ) {
		this.data = data;
		this.types = Object.keys( data );
	}

	getType( type ) {
		return Promise.resolve( this.data[ type ] );
	}
}

/** A clipboard that records each write: `[ { 'text/html', 'text/plain' } ]`, or `{ text }` for writeText(). */
export function fakeClipboard( written = [] ) {
	return {
		written,
		write: async ( items ) => {
			for ( const item of items ) {
				const entry = {};
				for ( const type of item.types ) {
					entry[ type ] = await readBlob( await item.getType( type ) );
				}
				written.push( entry );
			}
		},
		writeText: async ( text ) => {
			written.push( { text } );
		},
	};
}

/** A host that records the frame's titles and what is spoken; `clipboard` records what is written. */
export function host() {
	const record = { titles: [], spoken: [], written: [], timers: fakeTimers() };
	record.clipboard = fakeClipboard( record.written );
	record.provide = {
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/privacy-policy-guide.php', search: '' },
		speak: ( message ) => record.spoken.push( message ),
		clipboard: record.clipboard,
		clipboardItem: FakeClipboardItem,
		copyTimers: record.timers,
	};
	return record;
}

/** Mounts the Privacy Policy Guide (`core/privacy-policy-guide`) with `data`. */
export async function mountGuide( data = guideData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/privacy-policy-guide', data, page: { path: 'privacy-policy-guide.php', title: 'Privacy Policy Guide' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}
