// What wp_admin_get_media_new() and `POST wp-admin/v1/media/upload` answer
// (wp-includes/admin/media-new-page.php, media-actions.php: wp_admin_media_item(),
// WP_REST_Admin_Media_Controller::upload_failed()), built for Upload New Media's component tests,
// and the page mounted the way the router mounts it. A test passes what differs.
import { h } from 'vue';
import { mountPart } from '../../helpers/mount.mjs';
import { settle } from '../../helpers/settle.mjs';
import { fillContracts } from '../../helpers/contracts-table.mjs';
import Contracted from '../../../site/runtime/Contracted.js';

export { settle };

export const UPLOAD = 'wp-admin/v1/media/upload';
export const PREFERENCES = 'wp-admin/v1/screen-preferences/media';
export const MB = 1024 * 1024;

/** The `pluploadL10n` strings, as wp_default_scripts() localizes them. */
export const plupload = () => ( {
	queue_limit_exceeded: 'You have attempted to queue too many files.',
	file_exceeds_size_limit: '%s exceeds the maximum upload size for this site.',
	zero_byte_file: 'This file is empty. Please try another.',
	invalid_filetype: 'This file cannot be processed by the web server.',
	not_an_image: 'This file is not an image. Please try another.',
	image_memory_exceeded: 'Memory exceeded. Please try another smaller file.',
	image_dimensions_exceeded: 'This is larger than the maximum size. Please try another.',
	default_error: 'An error occurred in the upload. Please try again later.',
	missing_upload_url: 'There was a configuration error. Please contact the server administrator.',
	upload_limit_exceeded: 'You may only upload 1 file.',
	http_error: 'Unexpected response from the server. The file may have been uploaded successfully. Check in the Media Library or reload the page.',
	http_error_image: 'The server cannot process the image. This can happen if the server is busy or does not have enough resources to complete the task. Uploading a smaller image may help. Suggested maximum size is 2560 pixels.',
	upload_failed: 'Upload failed.',
	big_upload_failed: 'Please try uploading this file with the %1$sbrowser uploader%2$s.',
	big_upload_queued: '%s exceeds the maximum upload size for the multi-file uploader when used in your browser.',
	io_error: 'IO error.',
	security_error: 'Security error.',
	file_cancelled: 'File canceled.',
	upload_stopped: 'Upload stopped.',
	dismiss: 'Dismiss',
	crunching: 'Crunching…',
	deleted: 'moved to the Trash.',
	error_uploading: '“%s” has failed to upload.',
	unsupported_image: 'The server cannot process HEIC images. Convert it to JPEG before uploading.',
	noneditable_image: 'The web server cannot generate responsive image sizes for this image. Convert it to JPEG or PNG before uploading.',
	file_url_copied: 'The file URL has been copied to your clipboard',
} );

/** The page's labels. */
export const labels = () => ( {
	plupload: plupload(),
	failed: '“%s” has failed to upload.',
	copyUrl: 'Copy URL to clipboard',
	copied: 'Copied!',
	edit: 'Edit',
	dropFiles: 'Drop files to upload',
	or: 'or',
	selectFiles: 'Select Files',
	upload: 'Upload',
	cancel: 'Cancel',
	flashBypass: { before: 'You are using the multi-file uploader. Problems? Try the ', button: 'browser uploader', after: ' instead.' },
	htmlBypass: { before: 'You are using the browser’s built-in file uploader. The WordPress uploader includes multiple file selection and drag and drop capability. ', button: 'Switch to the multi-file uploader', after: '.' },
} );

/** The uploader's settings. `over` replaces any of its keys. */
export const settings = ( over = {} ) => ( { multiSelection: true, webpError: false, avifError: false, heicError: false, maxFileSize: 2 * MB, ...over } );

/** The six hooks, none hooked beyond core. */
export const noHooks = () => ( { preUpload: null, prePlupload: null, postPlupload: null, preHtml: null, postHtml: null, postUpload: null } );

/** The page's data. `over` replaces any of its keys. */
export const mediaNewData = ( over = {} ) => ( {
	title: 'Upload Media',
	bodyClasses: [ 'media-new-php' ],
	postId: 0,
	uploader: 'multi',
	canUpload: true,
	cannotUploadMarkup: null,
	overQuota: false,
	overQuotaHtml: null,
	maxUploadSize: 2 * MB,
	maxUploadSizeText: 'Maximum upload file size: 2 MB.',
	// PHP's empty array: no fields.
	params: [],
	settings: settings(),
	labels: labels(),
	hooks: noHooks(),
	resize: null,
	...over,
} );

/** The item of an upload's answer. `over` replaces any of its keys. */
export const mediaItem = ( over = {} ) => ( {
	id: 41,
	title: 'test-image',
	filename: 'test-image.jpg',
	thumbnail: { src: 'http://localhost/wp-content/uploads/2026/11/test-image-150x150.jpg' },
	edit: { path: 'post.php?post=41&action=edit', label: 'Edit' },
	success: null,
	url: 'http://localhost/wp-content/uploads/2026/11/test-image.jpg',
	...over,
} );

/** An API error, as runtime/api.js throws it; `headers` are the answer's, by lower-case name. */
export const apiError = ( message, status = 500, code = 'fixture_failure', data = null, headers = {} ) => Object.assign( new Error( message ), {
	status,
	code,
	data,
	headers: { get: ( name ) => headers[ String( name ).toLowerCase() ] ?? null },
} );

/** The `upload_failed` error of the upload route. */
export const uploadFailed = ( name, detail, status = 400 ) => apiError( `“${ name }” has failed to upload.`, status, 'upload_failed', { status, detail } );

/** A sub-size fatal: PHP's 500 with the attachment's header. */
export const subSizeFatal = ( id ) => apiError( 'There has been a critical error on this website.', 500, 'internal_server_error', { status: 500 }, { 'x-wp-upload-attachment-id': String( id ) } );

/** A file as the browser gives it. */
export const file = ( name, { type = 'image/jpeg', size = 1000 } = {} ) => {
	const made = new File( [ 'x' ], name, { type } );
	Object.defineProperty( made, 'size', { value: size } );
	return made;
};

export const loadContracts = () => fillContracts( [ 'media-new' ] );

/** A clipboard that records what it is given. */
export function clipboard() {
	const written = [];
	return { written, writeText: async ( text ) => written.push( text ) };
}

/** A host that records what the page gives it: notices, speech, the router's targets and the frame's titles. */
export function host() {
	const record = { notices: [], spoken: [], followed: [], navigated: [], titles: [], clipboard: clipboard() };
	record.provide = {
		notices: { add: ( notice ) => {
			record.notices.push( notice );
			return 'n' + record.notices.length;
		} },
		speak: ( message, politeness ) => record.spoken.push( politeness ? [ message, politeness ] : message ),
		router: {
			navigate: async ( url, options ) => record.navigated.push( options ? [ url, options ] : url ),
			follow: async ( answer ) => record.followed.push( answer ),
			refresh: async () => {},
		},
		frameChannel: { setTitle: ( title ) => record.titles.push( title ) },
		pageLocation: { origin: 'http://localhost', pathname: '/wp-admin/media-new.php', search: '' },
		clipboard: record.clipboard,
	};
	return record;
}

/** Mounts Upload New Media (`core/media-new`) with `data`. */
export async function mountMediaNew( data = mediaNewData(), record = host() ) {
	const wrapper = mountPart( { render: () => h( Contracted, { id: 'core/media-new', data, page: { path: 'media-new.php', title: 'Upload Media' } } ) }, {
		provide: record.provide,
		attachTo: document.body,
	} );
	await settle();
	wrapper.record = record;
	return wrapper;
}

/** Chooses `files` in Select Files (`#plupload-browse-button`). */
export async function choose( wrapper, files ) {
	const input = wrapper.find( '#plupload-browse-button' );
	Object.defineProperty( input.element, 'files', { value: files, configurable: true } );
	await input.trigger( 'change' );
	await settle();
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

/** The name of the file a FormData payload carries as `async-upload`. */
export const uploadedName = ( payload ) => payload?.get?.( 'async-upload' )?.name ?? null;
