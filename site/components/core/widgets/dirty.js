import { computed, reactive, watch } from 'vue';

/*
 * The unsaved widgets, as widgets.js keeps `dirtyWidgets`: a widget is marked once a field of its
 * opened form is edited, and cleared when it is saved or deleted. While any is marked, leaving the
 * page asks classic's question: through the router's leave warning, and `beforeunload` for the
 * document, which also opens the unsaved widgets of the theme's sidebars and focuses the first
 * one's first field, as classic does before it asks.
 */

/**
 * The dirty state of the page's widgets.
 *
 * @param {object}   options
 * @param {object}   [options.pageState] The page host's state (`setDirty`, `setLeaveWarning`).
 * @param {Function} options.message     The question (a getter).
 * @param {Function} options.reveal      Opens the unsaved widgets of the theme's sidebars and
 *        focuses the first one, given their IDs.
 * @return {object} `ids` (the marked IDs), `any`, mark(), clear(), clearAll(), onBeforeUnload().
 */
export function useDirtyWidgets( { pageState = null, message, reveal = () => {} } ) {
	const marked = reactive( new Set() );
	const any = computed( () => marked.size > 0 );

	function apply() {
		pageState?.setDirty?.( any.value );
		pageState?.setLeaveWarning?.( any.value ? message() : null );
	}
	watch( any, apply );

	const mark = ( id ) => {
		marked.add( id );
	};
	const clear = ( id ) => {
		marked.delete( id );
	};
	const clearAll = () => {
		marked.clear();
	};

	function onBeforeUnload( event ) {
		if ( ! any.value ) {
			return undefined;
		}
		reveal( [ ...marked ] );
		const text = message();
		event.preventDefault();
		event.returnValue = text;
		return text;
	}

	return { ids: marked, any, mark, clear, clearAll, onBeforeUnload, apply };
}
