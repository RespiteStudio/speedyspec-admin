/**
 * Contract of Available Tools (`tools.php`).
 *
 * `data` is the page's router data (wp_admin_get_tools()): the document `title`, the
 * `bodyClasses`, the `cards` (`{ id, title, markup }`: the converter card, given only to a user who
 * may import and manage the categories or the tags; `title` is text, `markup` inline markup whose
 * link is relative to the admin) and `toolBoxHtml` (what `tool_box` printed beyond core, or null);
 * or `{ failed: true }` when the screen could not be prepared. WordPress decides which cards show;
 * the old addresses of the screen (`tools.php?wp-privacy-policy-guide`) are router redirects.
 *
 * The implementation shows the classic screen's content inside the page host's `.wrap` and `h1`:
 * each card as `div.card` with its `h2.title` and its paragraph (kit/InlineMarkup), then
 * `toolBoxHtml` as classic prints it, its scripts run (kit/LegacyHtml). The page has no writes.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own.
 */
export default {
	id: 'core/tools',
	version: '1.0.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [],
};
