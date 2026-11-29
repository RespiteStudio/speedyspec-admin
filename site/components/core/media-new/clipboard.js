/*
 * Adapter over the Clipboard API for Upload New Media's Copy URL to clipboard, in place of the
 * ClipboardJS handlers.js uses (copyAttachmentUploadURLClipboard()).
 */

/**
 * Writes `text` to the clipboard.
 *
 * @param {string} text      The text, e.g. the file's URL.
 * @param {object} clipboard The Clipboard API (`writeText`): the page's `clipboard`, else
 *                           `navigator.clipboard`.
 * @return {Promise<void>} Resolves once written; rejects without a clipboard or when the write is
 *                         refused.
 */
export async function copyText( text, clipboard = globalThis.navigator?.clipboard ) {
	if ( ! clipboard || typeof clipboard.writeText !== 'function' ) {
		throw new Error();
	}
	await clipboard.writeText( String( text ) );
}
