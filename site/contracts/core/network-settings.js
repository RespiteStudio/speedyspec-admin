/**
 * Contract of Network Settings of the network admin (`network/settings.php`).
 *
 * `data` is the page's router data (wp_admin_get_network_settings()): `context` (`network`), the
 * document `title`, the `bodyClasses`, the `messages` the classic screen prints (`{ type, markup,
 * dismissible, id, cancel }`: "Settings saved.", "Network admin email updated.", the pending change
 * of the address), the form's `sections` (`{ id, title, fields }`, in classic's order, Language and
 * Menu only when classic shows them), `registrationNote` (the NOBLOGREDIRECT note, inline markup,
 * or null), `pendingEmail`, `language` (the Default Language select: `options` each `{ value,
 * label, installed }`, `selected`, `groups`; or null), `menuItems` (`{ key, label }`),
 * `pluginFieldsHtml` (what plugins print on `wpmu_options`, or null) with `pluginFieldsNote`,
 * `cancelLabel`, `saveRoute` and `cancelRoute` (relative to `wp-admin/v1/`, with
 * `context=network`); or `{ context, refusal, title }` when the classic screen refuses
 * (`refusal`: `{ status, heading, message }`, text). Since 1.1.0 a field's `type` may be `url`
 * (the Admin Address row, `admin_site_url`, after the network admin email).
 *
 * Each row of a section is `{ name, id, label, type, value, description, descriptionHidden, text,
 * options, min, input, notice }`: `type` is `text`, `email`, `number`, `textarea`, `radio`
 * (`options`, each `{ value, label }`), `checkbox` (`value` whether it is checked, `text` its
 * label), `language` or `menu` (`value` the keys of the checked menus); `text` around a number
 * holds `%s` where the control goes (the upload space's number is the row's `input`, a row of this
 * shape); `notice` is a notice inside the row (the pending address), of the shape of `messages`.
 *
 * WordPress decides which sections, rows and choices show, every value and text, which languages
 * are installed, and the routes; the implementation shows them and sends the requests it is given:
 *
 * - Save posts every field shown to `saveRoute`, as classic posts the whole form: checkboxes as
 *   booleans, `menu_items` as an object of the checked menu keys, each true (`{}` when none is).
 *   The answer is the page data again with its `notices` ("Settings saved."), which are shown. A
 *   failed answer says WordPress's message and keeps the typed values.
 * - While a save runs, the language spinner shows when the chosen language is not installed.
 * - "Cancel request" (a message or notice with `cancel`) sends `DELETE cancelRoute` and shows the
 *   answer, the page data with the pending change gone.
 *
 * `page` is the router's page. The page host renders the page title as the top-level heading; an
 * implementation renders none of its own. `pluginFieldsHtml` is shown as classic prints it
 * (kit/LegacyHtml), with the note that this screen does not save those fields; the messages,
 * notices and descriptions through kit/InlineMarkup; values and labels as text.
 *
 * `saved` carries the answer of a successful save.
 */
export default {
	id: 'core/network-settings',
	version: '1.1.0',
	// A page's contract: the proxy serves its files only to users who may open the page.
	page: true,
	props: {
		data: { type: 'Object', required: true },
		page: { type: 'Object', required: true },
	},
	slots: {},
	emits: [ 'saved' ],
};
