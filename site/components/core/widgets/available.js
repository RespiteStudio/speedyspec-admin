import WidgetsWidget from './widget.js';
import WidgetsChooser from './chooser.js';

/*
 * Available Widgets (`#available-widgets`), as widgets-form.php prints it: the name bar with its
 * toggle and "Deactivate %s" (`#removing-widget`, shown while a sidebar's widget is dragged over
 * the list), the description and `#widget-list`, each widget as wp_list_widgets() lists it
 * (widget.js as a template; a single widget already in a sidebar hidden). Clicking a widget asks
 * the page for the chooser (chooser.js), shown after that widget's description.
 */
export default {
	name: 'WidgetsAvailable',
	components: { WidgetsWidget, WidgetsChooser },
	props: {
		available: { type: Array, required: true }, // The available widgets' entries.
		labels: { type: Object, required: true },
		closed: { type: Boolean, default: false },
		chooserFor: { type: String, default: null }, // The ID of the widget the chooser is open for.
		sidebars: { type: Array, default: () => [] }, // The chooser's: the theme's, `[ { id, name } ]`.
		removing: { type: String, default: null }, // The title of the widget over the list, or null.
	},
	emits: [ 'toggle', 'choose', 'add', 'cancel' ],
	template: `
		<div id="available-widgets" :class="[ 'widgets-holder-wrap', { closed } ]">
			<div class="sidebar-name" @click="$emit( 'toggle' )">
				<button type="button" class="handlediv hide-if-no-js" :aria-expanded="closed ? 'false' : 'true'">
					<span class="screen-reader-text">{{ labels.availableWidgets }}</span>
					<span class="toggle-indicator" aria-hidden="true"></span>
				</button>
				<h2>{{ labels.availableWidgets }} <span id="removing-widget" :style="{ display: removing === null ? 'none' : 'inline' }">{{ labels.deactivate }} <span>{{ removing ?? '' }}</span></span></h2>
			</div>
			<div class="widget-holder">
				<div class="sidebar-description">
					<p class="description">{{ labels.availableDescription }}</p>
				</div>
				<div id="widget-list">
					<WidgetsWidget v-for="entry in available" :key="entry.partKey ?? entry.id" :entry="entry" :labels="labels" template :in-question="chooserFor === entry.id" @choose="$emit( 'choose', entry )">
						<WidgetsChooser v-if="chooserFor === entry.id" :sidebars="sidebars" :labels="labels" @add="( sidebar ) => $emit( 'add', entry, sidebar )" @cancel="$emit( 'cancel' )" />
					</WidgetsWidget>
				</div>
				<br class="clear" />
			</div>
			<br class="clear" />
		</div>
	`,
};
