/*
 * The Privacy Policy Guide's copy: an Adapter of the Clipboard API to the classic copy
 * (privacy-tools.js, "Privacy Policy page, copy action"). Classic hides the panel's tutorial
 * (`hide-privacy-policy-tutorial`), selects the panel's `.privacy-text-copy-content` (so that the
 * actions toolbar, with "Copied!" and the button's label, is never copied) and runs
 * `execCommand( 'copy' )`. Here the copy content is cloned without its `.privacy-policy-tutorial`
 * elements and written as `text/html` and `text/plain` with `navigator.clipboard.write()`,
 * falling back to `writeText()` (the plain text) where ClipboardItem is missing or the write is
 * refused. Where there is no Clipboard API (outside a secure context: an admin on plain http) or
 * every write fails, the clone is selected in an off-screen holder and copied with classic's
 * `execCommand( 'copy' )`; the holder then goes and the selection comes back. The page's own
 * elements are not touched.
 */

// Elements whose text a copied selection puts on lines of their own.
const BLOCKS = new Set( [ 'address', 'article', 'aside', 'blockquote', 'dd', 'div', 'dl', 'dt', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'ol', 'p', 'pre', 'section', 'table', 'tr', 'ul' ] );

/** Appends the text of `node` to `parts`, each block on its own line. */
function collectText( node, parts ) {
	for ( const child of node.childNodes ) {
		if ( child.nodeType === 3 ) {
			parts.push( child.nodeValue );
		} else if ( child.nodeType === 1 ) {
			const name = child.localName;
			if ( name === 'br' ) {
				parts.push( '\n' );
				continue;
			}
			const block = BLOCKS.has( name );
			if ( block ) {
				parts.push( '\n' );
			}
			collectText( child, parts );
			if ( block ) {
				parts.push( '\n' );
			}
		}
	}
	return parts;
}

/**
 * What a panel's Copy copies: its `.privacy-text-copy-content` without the tutorial, as markup
 * and as plain text (each block on its own line, spaces within a line collapsed). Pure: the panel
 * is read through a clone.
 *
 * @param {Element} panel The policy's `.privacy-settings-accordion-panel`.
 * @return {{html: string, text: string, content: Element}|null} The copy (`content`: the detached
 *         clone), or null when the panel has no copy content.
 */
export function policyCopy( panel ) {
	const content = panel?.querySelector?.( '.privacy-text-copy-content' );
	if ( ! content ) {
		return null;
	}
	const clone = content.cloneNode( true );
	for ( const tutorial of clone.querySelectorAll( '.privacy-policy-tutorial' ) ) {
		tutorial.remove();
	}
	const text = collectText( clone, [] ).join( '' )
		.split( '\n' )
		.map( ( line ) => line.replace( /[ \t\r\f\v ]+/g, ' ' ).trim() )
		.filter( ( line ) => line !== '' )
		.join( '\n' );
	return { html: clone.innerHTML.trim(), text, content: clone };
}

/**
 * Classic's copy: selects `content` (a clone) in an off-screen holder and runs
 * `execCommand( 'copy' )`, then removes the holder and puts the selection back.
 *
 * @param {Element}  content The copy content, detached.
 * @param {Document} doc     The document.
 * @return {boolean} Whether the document copied it.
 */
function execCopy( content, doc ) {
	if ( typeof doc?.execCommand !== 'function' || ! doc.body || typeof doc.getSelection !== 'function' ) {
		return false;
	}
	const holder = doc.createElement( 'div' );
	holder.setAttribute( 'aria-hidden', 'true' );
	holder.style.position = 'fixed';
	holder.style.left = '-9999px';
	holder.style.top = '0';
	holder.append( content );
	doc.body.append( holder );
	const selection = doc.getSelection();
	const kept = [];
	for ( let index = 0; index < ( selection?.rangeCount ?? 0 ); index++ ) {
		kept.push( selection.getRangeAt( index ) );
	}
	try {
		const range = doc.createRange();
		range.selectNodeContents( content );
		selection.removeAllRanges();
		selection.addRange( range );
		return doc.execCommand( 'copy' ) === true;
	} catch {
		return false;
	} finally {
		selection?.removeAllRanges();
		kept.forEach( ( range ) => selection.addRange( range ) );
		holder.remove();
	}
}

/**
 * Copies a panel's policy text to the clipboard (see policyCopy()).
 *
 * @param {Element} panel                   The policy's `.privacy-settings-accordion-panel`.
 * @param {object}  [options]
 * @param {object}  [options.clipboard]     The clipboard. Default `navigator.clipboard`.
 * @param {Function} [options.ClipboardItem] Its item constructor. Default the window's.
 * @param {Document} [options.document]     The document classic's execCommand( 'copy' ) runs in,
 *        where the clipboard is missing or refuses. Default the window's.
 * @return {Promise<boolean>} Whether the text was written.
 */
export async function copyPolicy( panel, { clipboard = globalThis.navigator?.clipboard, ClipboardItem = globalThis.ClipboardItem, document: doc = globalThis.document } = {} ) {
	const copy = policyCopy( panel );
	if ( ! copy ) {
		return false;
	}
	if ( clipboard && typeof ClipboardItem === 'function' && typeof clipboard.write === 'function' ) {
		try {
			await clipboard.write( [ new ClipboardItem( {
				'text/html': new Blob( [ copy.html ], { type: 'text/html' } ),
				'text/plain': new Blob( [ copy.text ], { type: 'text/plain' } ),
			} ) ] );
			return true;
		} catch {
			// Refused (a browser without text/html, say): the plain text below.
		}
	}
	if ( clipboard && typeof clipboard.writeText === 'function' ) {
		try {
			await clipboard.writeText( copy.text );
			return true;
		} catch {
			// Refused: classic's copy below.
		}
	}
	return execCopy( copy.content, doc );
}
