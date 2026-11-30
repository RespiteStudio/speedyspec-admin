/**
 * Contract of Upload New Media (`media-new.php`): the form media_upload_form() prints, its two
 * uploaders and the list of the files uploaded.
 *
 * `data` is the page's router data (wp_admin_get_media_new()):
 *
 * - `title`, `bodyClasses`; `postId`, the post uploads are attached to (0 for none);
 * - `uploader`: `multi` (the multi-file uploader) or `html` (the browser uploader);
 * - `canUpload` and `cannotUploadMarkup` (inline markup), `overQuota` and `overQuotaHtml` (what
 *   {@see 'upload_ui_over_quota'} prints: plugin output);
 * - `maxUploadSize` and `maxUploadSizeText` ("Maximum upload file size: %s.", text);
 * - `params`, the fields each upload posts besides the file and `post_id` (the
 *   {@see 'upload_post_params'} result), and `settings` (`multiSelection`, `webpError`,
 *   `avifError`, `heicError`, `maxFileSize`), from {@see 'plupload_init'};
 * - `labels`: the texts, `plupload` (the `pluploadL10n` strings, by key) among them, and the two
 *   bypass sentences `flashBypass` and `htmlBypass`, each `{ before, button, after }` (inline
 *   markup around the switch button's text);
 * - `hooks`: what each upload UI hook prints beyond core's callbacks (`preUpload`, `prePlupload`,
 *   `postPlupload`, `preHtml`, `postHtml`, `postUpload`), each HTML or null.
 *
 * Or `{ failed: true }` when the page could not be prepared.
 *
 * WordPress decides all of the above, and each upload's answer: `POST wp-admin/v1/media/upload`
 * (multipart, the file as `async-upload`, `post_id` and `params`) answers `{ item }` (the item
 * `async-upload.php?fetch=3` prints, as data: `id`, `title`, `filename`, `thumbnail`, `edit`,
 * `success`, `url`) or an `upload_failed` error (`message`, and the reason as `data.detail`).
 * An implementation:
 *
 * - refuses what handlers.js refuses before uploading (a file over `settings.maxFileSize`, a WebP
 *   or AVIF image the server cannot edit) and warns about HEIC images, with the `labels.plupload`
 *   texts;
 * - uploads the files one at a time, in the order chosen or dropped, each shown as a
 *   `.media-item` in `#media-items`: its progress, then the item (the title and file name as
 *   text, Edit or "Success", and Copy URL to clipboard), or the failure with Dismiss;
 * - retries an image whose upload answered a 5xx with the `X-WP-Upload-Attachment-ID` header
 *   through `wp/v2/media/{id}/post-process`, five times at most as handlers.js does, then removes
 *   the attachment (`DELETE wp/v2/media/{id}?force=true`) and says `http_error_image`;
 * - stores the uploader shown through `POST wp-admin/v1/screen-preferences/media`
 *   (`{ uploader }`) before it swaps the part;
 * - sends the browser uploader's Upload through the same route and then opens the Media list
 *   (`upload.php`), as classic redirects.
 *
 * `page` is the router's page. The page host renders the page title ("Upload Media") as the
 * top-level heading; an implementation renders none of its own. The hooks' output goes through
 * kit/LegacyHtml (trusted plugin output, its scripts run), the other server markup through
 * kit/InlineMarkup, and the attachment's title and file name are text.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/media-new',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [ 'saved' ],
};
