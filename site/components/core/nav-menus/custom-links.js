import { inject, ref } from 'vue';

/*
 * The Custom Links box (`#customlinkdiv`), as wp_nav_menu_item_link_meta_box() prints it and
 * nav-menu.js runs it (attachMenuEditListeners(), addCustomLink()):
 *
 * - Add to Menu checks the trimmed URL with nav-menu.js's pattern (validLink()). When it fails,
 *   the URL is marked (`form-invalid`, `aria-invalid`, `aria-describedby`), "Please provide a valid
 *   link." shows and is spoken assertively, and nothing is added.
 * - A key in the fields clears the error, but not the URL row's `has-error`, which the next Add to
 *   Menu click drops; Enter clicks Add to Menu.
 * - A valid link is added through the column's `add()` (`POST nav-menus/items` with the type, URL
 *   and Link Text, as addLinkToMenu() posts them), with the spinner; then the fields reset.
 *
 * Every input is disabled when WordPress says so (`disabled`, wp_nav_menu_disabled_check()).
 */

// nav-menu.js: http://example.com/, //example.com, /directory/, ?query-param, #target, mailto:foo@example.com.
const LINK = /^((\w+:)?\/\/\w.*|\w+:(?!\/\/$)|\/|\?|#)/;

/** Whether a Custom Links URL may be added (nav-menu.js's pattern, on the trimmed value). Pure. */
export const validLink = ( url ) => LINK.test( String( url ?? '' ).trim() );

export default {
	name: 'NavMenusCustomLinks',
	props: {
		labels: { type: Object, required: true },
		disabled: { type: Boolean, default: false },
		// `( items, { top } ) => Promise<boolean>`: the column's add.
		add: { type: Function, required: true },
	},
	setup( props ) {
		const speak = inject( 'speak', null ) ?? ( ( message, politeness ) => globalThis.wp?.a11y?.speak?.( message, politeness ) );
		const url = ref( '' );
		const name = ref( '' );
		const error = ref( false );
		// The URL row's `has-error`: only Add to Menu drops it, as its click handler does.
		const hasError = ref( false );
		const invalid = ref( false );
		const adding = ref( false );

		async function submit() {
			error.value = false;
			hasError.value = false;
			const value = url.value.trim();
			if ( ! validLink( value ) ) {
				error.value = true;
				hasError.value = true;
				invalid.value = true;
				speak( props.labels.invalidUrl ?? '', 'assertive' );
				return;
			}
			if ( adding.value ) {
				return;
			}
			adding.value = true;
			try {
				if ( await props.add( [ { type: 'custom', url: value, title: name.value } ], { top: false } ) ) {
					name.value = '';
					url.value = '';
					invalid.value = false;
				}
			} finally {
				adding.value = false;
			}
		}

		const button = ref( null );

		function keypress( event ) {
			error.value = false;
			if ( event.keyCode === 13 || event.key === 'Enter' ) {
				event.preventDefault();
				// As `$( '#submit-customlinkdiv' ).trigger( 'click' )`: the column sees the click.
				button.value?.click();
			}
		}

		return { url, name, error, hasError, invalid, adding, button, submit, keypress };
	},
	template: `
		<div class="customlinkdiv" id="customlinkdiv" :class="{ 'form-invalid': error }">
			<input type="hidden" value="custom" name="menu-item[-1][menu-item-type]" />
			<p id="menu-item-url-wrap" :class="[ 'wp-clearfix', { 'has-error': hasError } ]">
				<label for="custom-menu-item-url">{{ labels.url }}</label>
				<input id="custom-menu-item-url" name="menu-item[-1][menu-item-url]" type="text" :disabled="disabled" :class="[ 'code', 'menu-item-textbox', 'form-required', { 'form-invalid': invalid } ]" :placeholder="labels.urlPlaceholder" v-model="url" :aria-invalid="error ? 'true' : null" :aria-describedby="error ? 'custom-url-error' : null" @keypress="keypress" />
				<span id="custom-url-error" class="error-message" :style="error ? null : 'display: none;'">{{ labels.invalidUrl }}</span>
			</p>
			<p id="menu-item-name-wrap" class="wp-clearfix">
				<label for="custom-menu-item-name">{{ labels.linkText }}</label>
				<input id="custom-menu-item-name" name="menu-item[-1][menu-item-title]" type="text" :disabled="disabled" class="regular-text menu-item-textbox" v-model="name" @keypress="keypress" />
			</p>
			<p class="button-controls button-controls-customlinkdiv">
				<span class="add-to-menu">
					<input ref="button" id="submit-customlinkdiv" name="add-custom-menu-item" type="submit" :disabled="disabled" class="button submit-add-to-menu right" :value="labels.addToMenu" @click.prevent="submit" />
					<span :class="[ 'spinner', { 'is-active': adding } ]"></span>
				</span>
			</p>
		</div>
	`,
};
