/**
 * Contract of the Widgets page (`widgets.php` with classic widgets; WordPress keeps the block
 * widgets editor and accessibility mode on the classic screen).
 *
 * `data` is the page's router data (wp_admin_get_widgets_page()), or `failed` true when the page
 * could not be prepared:
 *
 * - `title` ("Widgets"), `bodyClasses` (`widgets-php`), `error` (null, or the classic refusal
 *   `{ kind: 'die', status, heading, message }`: `heading` text or null, `message` inline markup:
 *   the user may not edit theme options, or the theme is not widget-aware).
 * - `liveLink` (null, or `{ label, href }`: Manage with Live Preview, only with `customize`),
 *   `accessLink` (`{ on: { label, href } }`, the classic toggle), `messages` (`[ { type, markup,
 *   dismissible } ]`, from `message` and `error`); paths relative to `wp-admin/`.
 * - `available`, in wp_list_widgets()'s order: `{ idBase, id (the form's `widget-id`,
 *   `<idBase>-__i__` for a multi-widget), name (text), description (inline markup), multi, number
 *   (the next number of a multi-widget), hidden (a single widget already in a sidebar), formHtml,
 *   noForm, width, height, error, savable }`.
 * - `sidebars`, in classic's order (Inactive Widgets and the inactive or orphaned sidebars, then
 *   the theme's): `{ id, name (text), description (inline markup), classes, column (1 or 2 for the
 *   theme's, null on the left), open, kind ('theme', 'inactive' or 'orphan'), widgets }`, each of
 *   `widgets` `{ id, idBase, number, name (text), title (text), description (inline markup),
 *   formHtml, noForm, width, height, error, savable }` (`savable` false for a widget this screen
 *   does not save: an old-style one).
 * - `singleSidebar`, `clearInactive` (`{ enabled, label, description }`), `adminPageHtml`,
 *   `sidebarPageHtml` and `footerHtml` (null, or what plugins print on `widgets_admin_page` and
 *   `sidebar_admin_page`, and what the screen's footer prints for the core widgets: HTML) and
 *   `labels` (the texts of the screen, keyed).
 *
 * WordPress decides every text and state, the widgets, their forms, numbers and order, and which
 * sidebar is open; the implementation shows them, reproduces widgets.js, and sends:
 *
 * - Add (the chooser or a drag from Available Widgets): `POST wp-admin/v1/widgets` `{ idBase,
 *   number (0 for a single widget), sidebar, position, fields }`, `fields` the new widget's form
 *   (its template with `__i__` and `%i%` replaced by the number) as `[ [ name, value ] ]` in
 *   document order; answered `{ widget, sidebars }`.
 * - Save: `POST wp-admin/v1/widgets/<id>` `{ fields }`; answered `{ widget }` with its fresh
 *   `formHtml` and `title`.
 * - Delete, or a drag back to Available Widgets: `DELETE wp-admin/v1/widgets/<id>?sidebar=<id>`;
 *   answered `{ deleted, available }` (`available` `{ id, hidden: false }` for a single widget).
 * - A drag within or between sidebars: `POST wp-admin/v1/widgets/layout` `{ sidebars: { id: [
 *   widgetId ] } }`, every sidebar shown; answered `{ sidebars }`.
 * - Clear Inactive Widgets: `POST wp-admin/v1/widgets/clear-inactive`; answered `{ sidebars }`.
 *
 * The implementation keeps the classic DOM plugins read (`div.widget > .widget-inside > form`,
 * `.widget-content`, the hidden fields) and triggers `widget-added` and `widget-updated` through
 * jQuery with the widget, after its form's scripts ran.
 *
 * Every text of the data is shown as text; WordPress's markup through kit/InlineMarkup, which runs
 * nothing; plugin output (`formHtml`, `adminPageHtml`, `sidebarPageHtml`, `footerHtml`) through
 * kit/LegacyHtml, with its scripts. `page` is the router's page; the page host renders its title as
 * the top-level heading.
 */
export default {
	id: 'core/widgets',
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
