/*
 * The file queue of Upload New Media (functional core): what handlers.js and plupload decide about
 * the chosen files, as pure functions over a plain state. The page (core/media-new) is the
 * imperative shell that sends the uploads and the retries and keeps the state.
 *
 * The state is `{ items, notice, next }`: the files in the order they were added, the queue-level
 * error `#media-upload-error` shows (wpQueueError(), or null), and the next item id. An item is
 * `{ id, name, type, size, file, status, percent, tries, attachmentId, item, message, detail }`, its
 * `status` one of:
 *
 * - `queued`, `uploading` (with its `percent`);
 * - `done` (with `item`, the answer's item);
 * - `error`: the upload was refused (`message`, "“%s” has failed to upload.", and the reason
 *   `detail`), shown with Dismiss as async-upload.php's error-div;
 * - `refused`: refused before uploading (`message`, as uploadSizeError()), shown without Dismiss;
 * - `retrying`: an image whose sub-sizes failed (`attachmentId`, `tries`), see retry();
 * - `failed`: given up on, said in `notice`; it is not listed.
 *
 * The functions never change the state they are given.
 */

/** How many times the sub-sizes are tried again (handlers.js tryAgain(): `times > 4`). */
export const MAX_TRIES = 5;

const text = ( value ) => ( typeof value === 'string' ? value : '' );
const isImage = ( type ) => text( type ).startsWith( 'image/' );

/** An empty queue. */
export const emptyQueue = () => ( { items: [], notice: null, next: 1 } );

/**
 * Classic's text for a refusal or a failure: the `pluploadL10n` string of `code`
 * (`labels.plupload`), `default_error` for an unknown code, with `%s` the file's name.
 *
 * @param {string} code   A `pluploadL10n` key, e.g. `file_exceeds_size_limit`.
 * @param {object} labels The page's labels.
 * @param {string} [name] The file's name.
 * @return {string} The text, or '' without the strings.
 */
export function errorText( code, labels, name = '' ) {
	const strings = labels?.plupload && typeof labels.plupload === 'object' ? labels.plupload : {};
	const found = Object.hasOwn( strings, code ) ? strings[ code ] : strings.default_error;
	return text( found ).replace( '%s', name );
}

const replace = ( state, id, change ) => ( {
	...state,
	items: state.items.map( ( item ) => ( item.id === id ? { ...item, ...change } : item ) ),
} );

const find = ( state, id ) => state.items.find( ( item ) => item.id === id ) ?? null;

/**
 * Adds chosen or dropped files, as plupload's FilesAdded and filters do in handlers.js: the
 * queue-level notice is cleared; a file over `settings.maxFileSize` (when it is above 0) is a
 * `refused` item with `file_exceeds_size_limit`; a WebP or AVIF image is dropped with
 * `noneditable_image` when the settings refuse it; a HEIC image is warned about with
 * `unsupported_image` when the settings say so, and still queued.
 *
 * @param {object}   state    The queue.
 * @param {Array}    files    The files (`name`, `type`, `size`), in order.
 * @param {object}   settings The page's `settings`.
 * @param {object}   labels   The page's `labels`.
 * @return {object} The queue.
 */
export function enqueue( state, files, settings, labels ) {
	let next = state.next;
	let notice = null;
	const items = [ ...state.items ];
	const max = Number( settings?.maxFileSize ) || 0;

	for ( const file of Array.from( files ?? [] ) ) {
		const name = text( file?.name );
		const type = text( file?.type );
		const size = Number( file?.size ) || 0;
		const id = next++;

		if ( max > 0 && size > max ) {
			const said = errorText( 'file_exceeds_size_limit', labels, name );
			items.push( { id, name, type, size, file, status: 'refused', percent: 0, tries: 0, message: said } );
			continue;
		}
		if ( type === 'image/heic' && settings?.heicError ) {
			// Show the error, but do not block the upload.
			notice = errorText( 'unsupported_image', labels );
		} else if ( ( type === 'image/webp' && settings?.webpError ) || ( type === 'image/avif' && settings?.avifError ) ) {
			notice = errorText( 'noneditable_image', labels );
			continue;
		}
		items.push( { id, name, type, size, file, status: 'queued', percent: 0, tries: 0 } );
	}

	return { ...state, items, notice, next };
}

/**
 * The item to upload next, as plupload's queue runs one file at a time: the first queued one when
 * none is uploading or retrying, else null.
 */
export function nextQueued( state ) {
	if ( state.items.some( ( item ) => item.status === 'uploading' || item.status === 'retrying' ) ) {
		return null;
	}
	return state.items.find( ( item ) => item.status === 'queued' )?.id ?? null;
}

/** Starts an item's upload: `uploading`, at 0%. */
export const start = ( state, id ) => replace( state, id, { status: 'uploading', percent: 0 } );

/** Sets an item's progress, a percent kept between 0 and 100. */
export const progress = ( state, id, percent ) => replace( state, id, { percent: Math.min( 100, Math.max( 0, Math.round( Number( percent ) || 0 ) ) ) } );

const giveUp = ( state, id, notice ) => ( { ...replace( state, id, { status: 'failed' } ), notice } );

/**
 * Settles an item with the answer of its upload, or of its post-processing (`retried`):
 *
 * - `{ item }`: `done`;
 * - `{ error }` of the upload: a refusal with a message (the `upload_failed` error, or another
 *   4xx) is an `error` item, "“%s” has failed to upload." with the reason, as async-upload.php's
 *   error-div; an image's 5xx is `retrying` with the `X-WP-Upload-Attachment-ID` header's
 *   attachment, or `http_error_image` without it (tryAgain()); another 5xx is `http_error`
 *   (HTTP_ERROR) and WordPress unreachable `io_error` (IO_ERROR), both queue-level;
 * - `{ error, retried: true }` of a post-processing that was not a 5xx: its message, or
 *   `http_error_image`, queue-level.
 *
 * @param {object} state  The queue.
 * @param {number} id     The item.
 * @param {object} answer `{ item }`, or `{ error, retried }` (the API's error).
 * @param {object} labels The page's `labels`.
 * @return {object} The queue.
 */
export function settle( state, id, answer, labels ) {
	const entry = find( state, id );
	if ( ! entry ) {
		return state;
	}
	if ( answer?.item && typeof answer.item === 'object' ) {
		return replace( state, id, { status: 'done', percent: 100, item: answer.item } );
	}

	const error = answer?.error ?? null;
	const status = Number( error?.status ) || 0;
	const message = text( error?.message );

	if ( answer?.retried ) {
		return giveUp( state, id, message || errorText( 'http_error_image', labels ) );
	}
	if ( status >= 400 && status < 500 && message !== '' ) {
		const detail = error?.code === 'upload_failed' ? text( error?.data?.detail ) : message;
		const said = error?.code === 'upload_failed' ? message : text( labels?.failed ).replace( '%s', entry.name );
		return replace( state, id, { status: 'error', message: said, detail } );
	}
	if ( status >= 500 && status < 600 && isImage( entry.type ) ) {
		const attachmentId = Number( error?.headers?.get?.( 'X-WP-Upload-Attachment-ID' ) );
		if ( Number.isInteger( attachmentId ) && attachmentId > 0 ) {
			return replace( state, id, { status: 'retrying', attachmentId, tries: 0 } );
		}
		return giveUp( state, id, errorText( 'http_error_image', labels ) );
	}
	if ( status === 0 ) {
		return giveUp( state, id, errorText( 'io_error', labels ) );
	}
	return giveUp( state, id, errorText( 'http_error', labels ) );
}

/**
 * The next step of an image whose sub-sizes failed (handlers.js tryAgain()), called after its
 * upload's 5xx and after each post-processing's 5xx: `post-process` while it has been tried fewer
 * than MAX_TRIES times, then `cleanup`, the attachment to delete, with `http_error_image`.
 *
 * @param {object} state    The queue.
 * @param {number} id       The item (`retrying`).
 * @param {object} labels   The page's `labels`.
 * @return {{state: object, action: 'post-process'|'cleanup'|null, attachmentId: number}} The step.
 */
export function retry( state, id, labels ) {
	const entry = find( state, id );
	if ( ! entry || entry.status !== 'retrying' ) {
		return { state, action: null, attachmentId: 0 };
	}
	if ( entry.tries >= MAX_TRIES ) {
		return { state: giveUp( state, id, errorText( 'http_error_image', labels ) ), action: 'cleanup', attachmentId: entry.attachmentId };
	}
	return { state: replace( state, id, { tries: entry.tries + 1 } ), action: 'post-process', attachmentId: entry.attachmentId };
}

/** Removes an item (Dismiss). */
export const dismiss = ( state, id ) => ( { ...state, items: state.items.filter( ( item ) => item.id !== id ) } );

/** Decodes the entities of WordPress's rendered text (`title.rendered`), without inserting HTML. */
function decoded( value ) {
	const Parser = globalThis.DOMParser;
	if ( value === '' || ! Parser ) {
		return value;
	}
	return new Parser().parseFromString( value, 'text/html' ).documentElement.textContent ?? value;
}

/**
 * The item of an attachment whose sub-sizes a retry made, from the `wp/v2/media/{id}/post-process`
 * answer (tryAgain()'s uploadSuccess()): its title, file name, thumbnail and URL, as that answer
 * gives them. The answer has no Edit link, so the item shows none.
 *
 * @param {object} attachment The `wp/v2` attachment.
 * @return {object} The item, as the upload's answer gives it.
 */
export function attachmentItem( attachment ) {
	const url = text( attachment?.source_url );
	const file = text( attachment?.media_details?.file ) || url;
	const filename = file.split( /[\\/]/ ).pop() ?? '';
	const thumbnail = text( attachment?.media_details?.sizes?.thumbnail?.source_url );
	return {
		id: Number( attachment?.id ) || 0,
		title: text( attachment?.title?.raw ) || decoded( text( attachment?.title?.rendered ) ) || filename,
		filename,
		thumbnail: thumbnail ? { src: thumbnail } : null,
		edit: null,
		success: null,
		url,
	};
}
