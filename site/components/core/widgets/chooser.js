import { ref } from 'vue';

/*
 * The sidebar chooser (`.widgets-chooser`), as widgets-form.php prints it and widgets.js fills
 * and runs it: shown after the description of the available widget that was clicked, it lists a
 * button per sidebar of the theme (`aria-label` "Add to: %s", the first pressed and
 * `widgets-chooser-selected`); a click on a button presses it alone; Add Widget adds the widget to
 * the pressed sidebar; Cancel or Escape closes it.
 */
export default {
	name: 'WidgetsChooser',
	props: {
		sidebars: { type: Array, required: true }, // [ { id, name } ], the theme's.
		labels: { type: Object, required: true },
	},
	emits: [ 'add', 'cancel' ],
	setup( props, { emit } ) {
		const selected = ref( props.sidebars[ 0 ]?.id ?? null );
		const addTo = ( name ) => String( props.labels.addTo ?? '%s' ).replace( '%s', () => name );

		function onKeyup( event ) {
			if ( event.key === 'Escape' || event.key === 'Esc' || event.keyCode === 27 ) {
				emit( 'cancel' );
			}
		}

		return { selected, addTo, onKeyup, add: () => selected.value && emit( 'add', selected.value ) };
	},
	template: `
		<div class="widgets-chooser" style="display: block;" @keyup="onKeyup">
			<ul class="widgets-chooser-sidebars">
				<li v-for="sidebar in sidebars" :key="sidebar.id" :class="{ 'widgets-chooser-selected': selected === sidebar.id }">
					<button type="button" class="widgets-chooser-button" :aria-pressed="selected === sidebar.id ? 'true' : 'false'" :aria-label="addTo( sidebar.name )" @click="selected = sidebar.id">{{ sidebar.name.trim() }}</button>
				</li>
			</ul>
			<div class="widgets-chooser-actions">
				<button type="button" class="button widgets-chooser-cancel" @click="$emit( 'cancel' )">{{ labels.cancel }}</button>
				{{ ' ' }}<button type="button" class="button button-primary widgets-chooser-add" @click="add">{{ labels.addWidgetButton }}</button>
			</div>
		</div>
	`,
};
