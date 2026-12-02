const text = ( value ) => ( typeof value === 'string' ? value : '' );

/**
 * Compare Revisions' slider: native range inputs in place of revisions.js's jQuery UI slider
 * (ruling R7, "covered, differs"), so that the keyboard (the arrow keys, Home, End, Page Up and
 * Down) and the pointer both drive it. One input over the revisions, or two in compare-two mode
 * (`from-handle`, `to-handle`), whose handles cannot meet or cross (a move that would is put
 * back). Each input's `aria-valuetext` is its revision's date; the hidden help
 * (`tmpl-revisions-slider-hidden-help`) describes them.
 *
 * Emits `select( index, { commit } )` (one handle) or `select-pair( fromIndex, toIndex,
 * { commit } )`: `commit` false while the value moves (`input`), true once the move ends
 * (`change`), when the page writes the address.
 */
export default {
	name: 'RevisionsSlider',
	props: {
		revisions: { type: Array, required: true },
		labels: { type: Object, required: true },
		compareTwo: { type: Boolean, default: false },
		fromIndex: { type: Number, default: null },
		toIndex: { type: Number, required: true },
	},
	emits: [ 'select', 'select-pair' ],
	setup( props, { emit } ) {
		const dateOf = ( index ) => text( props.revisions[ index ]?.date );

		function moved( event, which, commit ) {
			const input = event?.target;
			const value = Number( input?.value );
			if ( ! Number.isInteger( value ) ) {
				return;
			}
			if ( which === 'to' && ! props.compareTwo ) {
				emit( 'select', value, { commit } );
				return;
			}
			const from = which === 'from' ? value : props.fromIndex;
			const to = which === 'to' ? value : props.toIndex;
			if ( ! Number.isInteger( from ) || from >= to ) {
				// The handles cannot meet or cross: put this one back.
				input.value = String( which === 'from' ? props.fromIndex : props.toIndex );
				return;
			}
			emit( 'select-pair', from, to, { commit } );
		}

		return { dateOf, moved, text, max: () => Math.max( props.revisions.length - 1, 0 ) };
	},
	template: `
		<div class="revisions-slider-hidden-help">
			<h2 class="screen-reader-text">{{ text( labels.selectRevision ) }}</h2>
			<p id="revisions-slider-hidden-help" hidden>{{ text( labels.sliderHelp ) }}</p>
		</div>
		<div class="wp-slider">
			<input
				v-if="compareTwo"
				type="range"
				class="from-handle"
				min="0"
				:max="max()"
				step="1"
				:value="fromIndex"
				:aria-valuetext="dateOf( fromIndex )"
				aria-labelledby="diff-title-from"
				aria-describedby="revisions-slider-hidden-help"
				@input="moved( $event, 'from', false )"
				@change="moved( $event, 'from', true )"
			/>
			<input
				type="range"
				:class="{ 'to-handle': compareTwo }"
				min="0"
				:max="max()"
				step="1"
				:value="toIndex"
				:aria-valuetext="dateOf( toIndex )"
				:aria-labelledby="compareTwo ? 'diff-title-to' : 'diff-title-to diff-title-author'"
				aria-describedby="revisions-slider-hidden-help"
				@input="moved( $event, 'to', false )"
				@change="moved( $event, 'to', true )"
			/>
		</div>
	`,
};
