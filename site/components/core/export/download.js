import { onBeforeUnmount, ref, watch } from 'vue';
import { __ } from '../../../runtime/text.js';
import { brokenText } from '../list-table-parts/page-chrome.js';

/*
 * The Export download: the form submits into the page's hidden frame, which shows its initial
 * about:blank. A download never commits a document to it, so it stays empty, and no history entry
 * is added. A document that does load there is a page instead of a file: classic's wp_die() page,
 * a refused or failed handler, or the login screen when the session has expired. What it says is
 * handed to the page, and the frame is replaced by a fresh one (a new key) on its initial
 * about:blank: navigating the used frame back to about:blank would no longer replace its entry, so
 * a second failed download would add one.
 */

const collapse = ( text ) => String( text ?? '' ).replace( /\s+/g, ' ' ).trim();

/**
 * What a document the frame loaded says, as text: its `#error-page` (the body of a wp_die() page),
 * else its body; '' for an empty document (the frame's about:blank). Pure but for the reads.
 *
 * @param {Document|null} doc The frame's document, or null when the page cannot read it.
 * @return {string|null} The text, '' for an empty document, null for an unreadable one.
 */
export function frameText( doc ) {
	if ( ! doc ) {
		return null;
	}
	const body = doc.body;
	if ( ! body || collapse( body.textContent ) === '' ) {
		return '';
	}
	return collapse( ( doc.getElementById( 'error-page' ) ?? body ).textContent );
}

/** Whether the frame was sent to a login screen (`…/wp-login.php`): the session has expired. */
function atLogin( frame ) {
	try {
		return /\/wp-login\.php$/.test( String( frame.contentWindow?.location?.pathname ?? '' ) );
	} catch {
		return false;
	}
}

/**
 * Watches the download frame. Call it in the page's `setup()` with the frame's template ref, and
 * give the frame `:key="frameKey"`.
 *
 * @param {import('vue').Ref<HTMLIFrameElement|null>} iframe The frame.
 * @param {object} [options]
 * @param {(message: string) => void} [options.onFailure] Called with what a page the frame loaded
 *        says (text): its die text, the generic failure for a page it cannot read, or that the
 *        session expired for the login screen.
 * @return {{frameKey: import('vue').Ref<number>}} The frame's key, changed after each failure.
 */
export function useExportDownload( iframe, { onFailure = () => {} } = {} ) {
	const frameKey = ref( 0 );

	function loaded() {
		const frame = iframe.value;
		if ( ! frame ) {
			return;
		}
		let doc = null;
		try {
			doc = frame.contentDocument;
		} catch {
			doc = null;
		}
		const text = frameText( doc );
		if ( text === '' ) {
			return;
		}
		const expired = atLogin( frame );
		frameKey.value++;
		onFailure( expired ? __( 'Your session has expired. Please log in to continue where you left off.', 'default' ) : text ?? brokenText() );
	}

	// The frame comes and goes with the form (a failed read shows neither) and with its key.
	watch( iframe, ( frame, before ) => {
		before?.removeEventListener( 'load', loaded );
		frame?.addEventListener( 'load', loaded );
	}, { immediate: true } );
	onBeforeUnmount( () => iframe.value?.removeEventListener( 'load', loaded ) );

	return { frameKey };
}
