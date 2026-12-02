/**
 * Contract of Press This (`press-this.php`) while the Press This plugin is not active: the
 * "Installation Required" prompt. With the plugin active the router answers the classic screen
 * (core/legacy), which prints the plugin's own document; this contract is not used then.
 *
 * `data` is the page's router data (wp_admin_get_press_this()): the document `title`, the
 * `bodyClasses`, the `message` ("The Press This plugin is required.", or "Press This is not
 * available. Please contact your site administrator.") and the `action` that follows it, or null:
 *
 * - `action.kind` `activate`: `{ label, request }`, Activate Press This (`request`: `{ method,
 *   route, body }`, `POST plugins/activate` from `press-this`);
 * - `install`: `{ label, request }`, Install Now (`POST plugins/install` with `screen:
 *   'press-this'`);
 * - `text`: `{ markup }`, on a subsite: install Press This from the main site (inline markup).
 *
 * Or `{ failed: true }` when the screen could not be prepared.
 *
 * WordPress decides which prompt shows, its texts, its action and requests; the implementation
 * shows them and sends the requests it is given:
 *
 * - Install Now queues the request through the shared package queue, "Installing..." while it
 *   runs. The answer's `action` replaces the prompt's, and "Installation completed successfully."
 *   is spoken. A failure shows "Installation failed: %s" and Install Now again. A job that answers
 *   `fs_credentials_required` opens core/filesystem-credentials; cancelled, Install Now comes back
 *   and "Update canceled." is spoken.
 * - Activate Press This posts its request and follows the answer through the router
 *   (`press-this.php` again, now the plugin's document).
 *
 * `page` is the router's page. The page host renders the page title ("Installation Required") as
 * the top-level heading; an implementation renders none of its own. The subsite sentence goes
 * through kit/InlineMarkup, so that nothing in it runs.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/press-this',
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
