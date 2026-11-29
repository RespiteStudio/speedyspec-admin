import { ref, watch } from 'vue';
import NavMenusMetaBox from './meta-box.js';
import NavMenusCustomLinks from './custom-links.js';
import NavMenusLegacyBox from './legacy-box.js';

/*
 * The Add menu items boxes (`#side-sortables.accordion-container`), as do_accordion_sections()
 * prints them and accordion.js runs them: in WordPress's order, the first visible box open
 * (`open`, `aria-expanded`); a click on a box's title opens it and closes the open one, or closes
 * it when it is open. A box Screen Options hides is not shown. Each box is its kind's part: a post
 * type or taxonomy (meta-box.js), Custom Links (custom-links.js), or a plugin's (legacy-box.js),
 * and adds items through `add()`. `has-no-menu-item` marks a box whose tab lists nothing.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );

export default {
	name: 'NavMenusMetaBoxes',
	components: { NavMenusMetaBox, NavMenusCustomLinks, NavMenusLegacyBox },
	props: {
		boxes: { type: Array, default: () => [] },
		labels: { type: Object, required: true },
		hiddenBoxes: { type: Array, default: () => [] },
		disabled: { type: Boolean, default: false },
		oneLocation: { type: Boolean, default: false },
		// `( items, { top } ) => Promise<boolean>`.
		add: { type: Function, required: true },
	},
	setup( props ) {
		const openId = ref( null );
		const empty = ref( {} );
		const reset = () => {
			openId.value = list( props.boxes ).find( ( box ) => box?.open === true )?.id ?? null;
			empty.value = {};
		};
		reset();
		watch( () => props.boxes, reset );

		const toggle = ( id ) => {
			openId.value = openId.value === id ? null : id;
		};
		const setEmpty = ( id, value ) => {
			empty.value = { ...empty.value, [ id ]: value === true };
		};

		return { openId, empty, toggle, setEmpty, list };
	},
	template: `
		<div id="side-sortables" class="accordion-container">
			<ul class="outer-border">
				<li v-for="box in list( boxes )" :key="box.id" :id="box.id" :class="[ 'control-section', 'accordion-section', { open: openId === box.id }, box.id ]" :style="hiddenBoxes.includes( box.id ) ? 'display: none;' : null">
					<h3 class="accordion-section-title hndle">
						<button type="button" class="accordion-trigger" :aria-expanded="openId === box.id ? 'true' : 'false'" :aria-controls="box.id + '-content'" @click="toggle( box.id )">
							<span class="accordion-title">{{ box.title }} <span class="dashicons dashicons-arrow-down" aria-hidden="true"></span></span>
						</button>
					</h3>
					<div :class="[ 'accordion-section-content', { 'has-no-menu-item': empty[ box.id ] } ]" :id="box.id + '-content'">
						<div class="inside">
							<NavMenusMetaBox v-if="box.kind === 'post_type' || box.kind === 'taxonomy'" :box="box" :labels="labels" :disabled="disabled" :one-location="oneLocation" :add="add" @empty="( value ) => setEmpty( box.id, value )" />
							<NavMenusCustomLinks v-else-if="box.kind === 'custom'" :labels="labels" :disabled="disabled" :add="add" />
							<NavMenusLegacyBox v-else :html="typeof box.html === 'string' ? box.html : ''" :add="add" />
						</div>
					</div>
				</li>
			</ul>
		</div>
	`,
};
