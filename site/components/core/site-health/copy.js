/*
 * Adapter over the Clipboard API for the Info tab's Copy button: classic copies the button's
 * `data-clipboard-text` with ClipboardJS; the native page writes the same text with
 * navigator.clipboard.writeText(), as the Media Library's Copy URL does. Nothing is requested.
 */

/**
 * Puts a text on the clipboard.
 *
 * @param {string} text The text.
 * @return {Promise<boolean>} Whether it was written: false when the browser has no Clipboard API
 *                            or refuses the write.
 */
export async function copyText( text ) {
	const clipboard = globalThis.navigator?.clipboard;
	if ( typeof clipboard?.writeText !== 'function' ) {
		return false;
	}
	try {
		await clipboard.writeText( String( text ?? '' ) );
		return true;
	} catch {
		return false;
	}
}
