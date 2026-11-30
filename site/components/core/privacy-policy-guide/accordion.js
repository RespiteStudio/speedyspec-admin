import { ref } from 'vue';

/**
 * One section of the Privacy Policy Guide's accordions, in the classic markup and as
 * privacy-tools.js ("Accordion handling in various new Privacy settings pages") toggles it: an
 * `h4.privacy-settings-accordion-heading` with its `button.privacy-settings-accordion-trigger`
 * (`aria-expanded`, `aria-controls` the panel) and the `div.privacy-settings-accordion-panel`,
 * hidden until the trigger opens it; the trigger closes it again. The trigger is a native button,
 * so Enter and Space work as a click.
 *
 * Slots: `title` (the trigger's text and badge, before its icon) and the default (the panel).
 */
export default {
	name: 'PrivacyPolicyGuideAccordion',
	props: {
		// The panel's ID, e.g. `privacy-settings-accordion-block-1`.
		id: { type: String, required: true },
		// More classes for the panel, e.g. `privacy-text-box-body`.
		panelClass: { type: String, default: '' },
	},
	setup() {
		const open = ref( false );
		const toggle = () => {
			open.value = ! open.value;
		};
		return { open, toggle };
	},
	template: `
		<h4 class="privacy-settings-accordion-heading">
			<button :aria-expanded="open ? 'true' : 'false'" class="privacy-settings-accordion-trigger" :aria-controls="id" type="button" @click="toggle">
				<slot name="title" />
				<span class="icon"></span>
			</button>
		</h4>
		<div :id="id" :class="[ 'privacy-settings-accordion-panel', panelClass ]" :hidden="! open">
			<slot />
		</div>
	`,
};
