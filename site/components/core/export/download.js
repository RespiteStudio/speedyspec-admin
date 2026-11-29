import { onBeforeUnmount, ref, watch } from 'vue';
import { brokenText } from '../list-table-parts/page-chrome.js';

/*
 * The Export download: the form submits into the page's hidden frame, which shows its initial
 * about:blank. A download never commits a document to it, so it stays empty, and no history entry
 * is added. A document that does load there is a page instead of a file: classic's wp_die() page,
 * a refused or failed handler. Its text shows in the page, and the frame goes back to about:blank
 * with location.replace(), which adds no history entry either.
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

/**
 * Watches the download frame. Call it in the page's `setup()` with the frame's template ref.
 *
 * @param {import('vue').Ref<HTMLIFrameElement|null>} iframe The frame.
 * @return {{message: import('vue').Ref<string|null>, dismiss: Function}} What the last page the
 *         frame loaded says (text), or null; dismiss() (also on a new download) clears it.
 */
export function useExportDownload( iframe ) {
	const message = ref( null );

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
		message.value = text ?? brokenText();
		try {
			frame.contentWindow?.location?.replace( 'about:blank' );
		} catch ( error ) {
			console.warn( 'Could not reset the export download frame:', error );
		}
	}

	// The frame comes and goes with the form (a failed read shows neither).
	watch( iframe, ( frame, before ) => {
		before?.removeEventListener( 'load', loaded );
		frame?.addEventListener( 'load', loaded );
	}, { immediate: true } );
	onBeforeUnmount( () => iframe.value?.removeEventListener( 'load', loaded ) );

	return {
		message,
		dismiss: () => {
			message.value = null;
		},
	};
}
