import { computed } from 'vue';
import InlineMarkup from '../../../kit/InlineMarkup.js';
import WidgetsWidget from './widget.js';

/*
 * A sidebar of the screen (`div.widgets-holder-wrap`), as widgets-form.php and
 * wp_list_widget_controls() print it: `div#<id>.widgets-sortables` with the name bar (the toggle,
 * `data-add-to`, the name and its spinner), the description (InlineMarkup) and the widgets
 * (widget.js). The sidebars of the left column (Inactive Widgets, the inactive and orphaned ones)
 * sit in `.widget-holder.inactive`; Inactive Widgets adds Clear Inactive Widgets and its
 * description. The name bar opens and closes the sidebar (`closed`, not stored). While a widget is
 * dragged over it, `div.widget-placeholder` shows where it would drop.
 */
export default {
	name: 'WidgetsSidebar',
	components: { InlineMarkup, WidgetsWidget },
	props: {
		sidebar: { type: Object, required: true }, // The page's sidebar state.
		widgets: { type: Array, required: true }, // Its widgets' entries, in order.
		labels: { type: Object, required: true },
		placeholder: { type: Number, default: null }, // Where a dragged widget would drop.
		lifted: { type: String, default: null }, // The ID of the widget being dragged.
		hover: { type: Boolean, default: false }, // A drag is under way.
		busy: { type: Boolean, default: false },
		clearInactive: { type: Object, default: null }, // `{ enabled, label, description, busy }` on Inactive Widgets.
	},
	emits: [ 'toggle', 'save', 'remove', 'dirty', 'clear' ],
	setup( props ) {
		const left = computed( () => props.sidebar.kind !== 'theme' );
		const addTo = computed( () => String( props.labels.addTo ?? '%s' ).replace( '%s', () => props.sidebar.name ) );
		const classes = computed( () => [ ...( Array.isArray( props.sidebar.classes ) ? props.sidebar.classes : [ 'widgets-holder-wrap' ] ), { closed: props.sidebar.closed === true, 'widget-hover': props.hover } ] );
		// The placeholder's place among the shown widgets (the dragged one is not counted).
		const before = ( index ) => {
			if ( props.placeholder === null ) {
				return false;
			}
			const shown = props.widgets.slice( 0, index ).filter( ( entry ) => entry.id !== props.lifted ).length;
			return props.widgets[ index ].id !== props.lifted && shown === props.placeholder;
		};
		const after = computed( () => props.placeholder !== null && props.placeholder >= props.widgets.filter( ( entry ) => entry.id !== props.lifted ).length );
		return { left, addTo, classes, before, after };
	},
	template: `
		<div :class="classes" :hidden="sidebar.gone === true ? true : null">
			<div v-if="left" class="widget-holder inactive">
				<div :id="sidebar.id" class="widgets-sortables" :data-sidebar-kind="sidebar.kind">
					<div class="sidebar-name" :data-add-to="addTo" @click="$emit( 'toggle' )">
						<button type="button" class="handlediv hide-if-no-js" :aria-expanded="sidebar.closed ? 'false' : 'true'">
							<span class="screen-reader-text">{{ sidebar.name }}</span>
							<span class="toggle-indicator" aria-hidden="true"></span>
						</button>
						<h2>{{ sidebar.name }} <span :class="[ 'spinner', { 'is-active': busy } ]"></span></h2>
					</div>
					<div v-if="sidebar.description" class="sidebar-description">
						<p class="description"><InlineMarkup :html="sidebar.description" /></p>
					</div>
					<template v-for="( entry, index ) in widgets" :key="entry.partKey ?? entry.id">
						<div v-if="before( index )" class="widget-placeholder"></div>
						<WidgetsWidget :entry="entry" :labels="labels" :sidebar="sidebar.id" :index="index" :lifted="entry.id === lifted" @save="( form ) => $emit( 'save', entry, form )" @remove="$emit( 'remove', entry )" @dirty="$emit( 'dirty', entry )" />
					</template>
					<div v-if="after" class="widget-placeholder"></div>
				</div>
				<div v-if="clearInactive" class="remove-inactive-widgets">
					<form method="post" @submit.prevent="$emit( 'clear' )">
						<p>
							<input type="submit" name="removeinactivewidgets" id="inactive-widgets-control-remove" class="button delete" :value="clearInactive.label" :disabled="! clearInactive.enabled" @click.prevent="$emit( 'clear' )" />
							<span :class="[ 'spinner', { 'is-active': clearInactive.busy === true } ]"></span>
						</p>
					</form>
				</div>
			</div>
			<p v-if="clearInactive" class="description">{{ clearInactive.description }}</p>
			<div v-if="! left" :id="sidebar.id" class="widgets-sortables" :data-sidebar-kind="sidebar.kind">
				<div class="sidebar-name" :data-add-to="addTo" @click="$emit( 'toggle' )">
					<button type="button" class="handlediv hide-if-no-js" :aria-expanded="sidebar.closed ? 'false' : 'true'">
						<span class="screen-reader-text">{{ sidebar.name }}</span>
						<span class="toggle-indicator" aria-hidden="true"></span>
					</button>
					<h2>{{ sidebar.name }} <span :class="[ 'spinner', { 'is-active': busy } ]"></span></h2>
				</div>
				<div v-if="sidebar.description" class="sidebar-description">
					<p class="description"><InlineMarkup :html="sidebar.description" /></p>
				</div>
				<template v-for="( entry, index ) in widgets" :key="entry.partKey ?? entry.id">
					<div v-if="before( index )" class="widget-placeholder"></div>
					<WidgetsWidget :entry="entry" :labels="labels" :sidebar="sidebar.id" :index="index" :lifted="entry.id === lifted" @save="( form ) => $emit( 'save', entry, form )" @remove="$emit( 'remove', entry )" @dirty="$emit( 'dirty', entry )" />
				</template>
				<div v-if="after" class="widget-placeholder"></div>
			</div>
		</div>
	`,
};
