/**
 * Contract of Compare Revisions (`revision.php`): the classic `.wrap` heading and the revisions
 * interface revisions.js draws (the controls, the meta and the diff).
 *
 * `data` is the page's router data (wp_admin_get_revisions()):
 *
 * - `title`, `bodyClasses`, `menuCurrent`;
 * - `heading`: `title` ("Compare Revisions of “<title>”", text, which the page host shows as the
 *   heading, see core/frame 1.3.0) and `editPath` (the post's edit screen, an admin path or an
 *   absolute URL); `returnLabel` ("← Go to editor", text, the link to `editPath`);
 * - `locked`: whether another user edits the post (the restore buttons are disabled);
 * - `settings`: wp_prepare_revisions_for_js() as classic localizes it, with each revision's
 *   `restore` request (`{ method, route }`, or null) in place of its URL and its author's
 *   `avatar` and `avatar2x` URLs (or null), and each field of `diffData` flagged `legacy`;
 * - `labels`: the screen's texts, by key (`%s` kept).
 *
 * Or `{ failed: true }` when the page could not be prepared.
 *
 * WordPress decides all of the above, each pair's diff (`GET wp-admin/v1/revisions/diffs`, `post`
 * and `compare[]` pairs `'<from>:<to>'`, answering `[ { id, fields: [ { id, name, diff, legacy } ] } ]`)
 * and each restore (`POST wp-admin/v1/<restore.route>`, answering `{ redirect, location }`: the
 * editor with `message=5`, or classic's `edit.php` when it refuses). An implementation:
 *
 * - shows one revision compared with the one before it (Previous, Next and a slider), or any two
 *   (Compare any two revisions, offered with three revisions or more), loading the diffs it has
 *   not been given and preloading the neighbours as revisions.js does;
 * - writes each position's address as revisions.js's router does (`revision.php?revision=<id>`,
 *   or `?from=<a>&to=<b>`) through the router's setAddress(), with no page read, and reselects
 *   on Back and Forward (pageState's onAddress());
 * - shows the From and To meta, and Restore This Revision (or Restore This Autosave) on To when
 *   the revision has a `restore` request, disabled for the current revision and while the post is
 *   locked; it posts the request and follows the answer;
 * - shows each field's name and diff, "These revisions are identical." when no field differs,
 *   and classic's load-failure text when a diff cannot be loaded.
 *
 * `page` is the router's page. The page host renders `heading.title` as the top-level heading; an
 * implementation renders none of its own. Each core field's diff is server markup shown through
 * kit/InertHtml (keeping only the classes of core's diff tables); a field a
 * plugin's `wp_get_revision_ui_diff` filter made (`legacy`) goes through kit/LegacyHtml (trusted
 * plugin output, its scripts run). The other texts are text.
 *
 * `saved` carries each answer of a write route.
 */
export default {
	id: 'core/revisions',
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
