/**
 * Contract of the notices area. `notices` is the notices service's list of
 * `{ id, type, message, dismissible, action?, markup?, html?, assets?, code? }`; `markup` is the
 * message as HTML with links or code, which an implementation must not insert as HTML (the
 * kit's InlineMarkup shows it safely). `html` (1.1.0) is what a classic `admin_notices`
 * callback of the page printed, with the `assets` (`{ scripts, styles, ajaxurl }`) it queued,
 * which only the frame adds (the service's addCaptured(); `add()` never takes raw HTML):
 * trusted, capability-gated plugin output, shown as it is with the kit's LegacyHtml; its
 * `message` is empty. `code` (1.2.0) is the settings error code a settings page's notice shows:
 * an implementation names that notice's element `setting-error-{code}`, as classic
 * settings_errors() does (runtime/notices.js noticeDomId()). `dismiss` carries a notice id.
 */
export default {
	id: 'core/notices',
	version: '1.2.0',
	props: {
		notices: { type: 'Array', required: true },
	},
	slots: {
		before: { props: { notices: { type: 'Array', required: true } } },
		after: { props: { notices: { type: 'Array', required: true } } },
	},
	emits: [ 'dismiss' ],
};
