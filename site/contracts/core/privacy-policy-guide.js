/**
 * Contract of the Privacy Policy Guide (`privacy-policy-guide.php`, and the Privacy settings'
 * Policy Guide tab `options-privacy.php?tab=policyguide`, which shows the same screen).
 *
 * `data` is the page's router data (wp_admin_get_privacy_policy_guide()): the document `title`,
 * `heading.title` (the screen's `h1`, "Privacy", which the page host renders), the `bodyClasses`,
 * the `tabs` (`{ label, path, current }`: Settings, then the Policy Guide, current; `path` is
 * relative to the admin, the Policy Guide's the address the user can open), `guide.html` (core's
 * default policy content, sanitised markup), the `sections` (each suggested policy:
 * `{ id, pluginName, badge, removedNotice, policyHtml, copy }`, with `pluginName` and
 * `removedNotice` text, `badge` null or `{ kind: 'removed'|'updated', text }`, `policyHtml`
 * sanitised markup and `copy` null for a removed policy, else `{ label, screenReaderText }`) and
 * `keepClasses` (the classes kept on the policy markup, which the copy needs); or
 * `{ failed: true }` when the screen could not be prepared. WordPress decides the sections, their
 * badges, dates, removed notices and Copy buttons, and the guide's address.
 *
 * The implementation shows the classic screen's content: the tab strip, the introduction, the
 * guide's accordion and one accordion section per policy, as privacy-tools.js toggles them
 * (`aria-expanded`, `hidden`). Policy texts are content, shown as inert markup (kit/InertHtml)
 * with `keepClasses` kept; nothing in them runs. Copy writes the panel's policy text without its
 * tutorial (`text/html` and `text/plain`) to the clipboard, shows "Copied!" for 3 seconds and
 * says so. The page has no writes.
 *
 * `page` is the router's page. The page host renders the page's heading as the top-level
 * heading; an implementation renders none of its own.
 */
export default {
	id: 'core/privacy-policy-guide',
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
