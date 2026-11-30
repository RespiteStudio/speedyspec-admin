import { computed, nextTick, shallowRef, unref } from 'vue';
import { __ } from '../../../runtime/text.js';
import { failureText } from '../list-table-parts/page-chrome.js';
import { usePackageQueue } from '../package-parts/runner.js';
import { announce } from '../package-parts/events.js';
import { ROUTE } from '../package-parts/page-actions.js';
import { begun, runState, settled, summary, withoutItems } from './run-state.js';
import { rowKey } from './selection.js';

/*
 * The runs of WordPress Updates (U4): what update-core.php's `do-plugin-upgrade`,
 * `do-theme-upgrade` and `do-translation-upgrade` do, on the page itself.
 *
 * - The page has one package queue (useUpdatesQueue(), over package-parts/runner.js), so that one
 *   job runs at a time, whichever section or the core update it is for, and the leave warning
 *   follows it. Each job brings its own route and callbacks.
 * - A plugin or theme run (useSectionRun()) queues one job per submitted row, the row's request
 *   (`screen: 'update-core'`), as updates.js updates them one by one ("covered, differs": classic
 *   posts them all to one bulk_upgrade() in an iframe). Its progress is update-core/run-state.js;
 *   each answer's `menuCounts` go to the frame (`frameChannel.setMenuCounts()`), its `section`
 *   becomes the section shown, its `completeActions` the run's (the last answer's show). updates.js's
 *   events are triggered with the classic shape (package-parts/events.js).
 * - A translation run is one job: the section's request with translationBody()'s fields. A redirect
 *   answer (none selected: `translation_updates=deferred`) is followed through the router once the
 *   leave warning is off; any other shows its `log` and `results`, and its section.
 * - `fs_credentials_required` pauses the queue and opens the Connection Information dialog;
 *   cancelled, the jobs are dropped, "Update canceled." is spoken, and a plugin or theme job is
 *   announced as `credential-modal-cancel`, as updates.js does.
 */

const list = ( value ) => ( Array.isArray( value ) ? value : [] );
const text = ( value ) => ( value === null || value === undefined ? '' : String( value ) );
const strings = ( value ) => list( value ).filter( ( item ) => typeof item === 'string' && item !== '' );
const body = ( request ) => ( request?.body && typeof request.body === 'object' && ! Array.isArray( request.body ) ? request.body : {} );
// A request's route: `path`, or `route` (the theme routes, as 3h gives them).
const routeOf = ( request ) => text( request?.path ?? request?.route ).replace( /^\/+/, '' );
const UP_TO_DATE = 'up_to_date';

/** The package type, the job key prefix and the event names of each section. */
const KINDS = {
	plugins: { type: 'plugin', prefix: 'plugin:', updating: 'wp-plugin-updating', success: 'wp-plugin-update-success', failure: 'wp-plugin-update-error' },
	themes: { type: 'theme', prefix: 'theme:', updating: 'wp-theme-updating', success: 'wp-theme-update-success', failure: 'wp-theme-update-error' },
};

/** Whether an answer is where a write leads (`{ redirect, location }`) rather than a run's result. Pure. */
export const isRedirect = ( answer ) => typeof answer?.redirect === 'string' && ! Array.isArray( answer?.log );

/**
 * The page's one package queue. Call it in the page's `setup()`.
 *
 * @param {object} credentials The page's useCredentials().
 * @return {{add: Function, reset: Function, busy: import('vue').Ref<boolean>}} `add( job, handlers )`
 *         queues `{ kind, key, body }` with its `handlers` (`path`, and the callbacks `begin( job )`,
 *         `succeed( job, answer )`, `fail( job, error )`, `dropped( jobs )`), and returns whether it
 *         was queued (a key already queued or running is not); `reset()` empties the queue and
 *         drops the answers on their way; `busy` is true while a job runs or waits.
 */
export function useUpdatesQueue( credentials ) {
	const handlers = new Map();
	const of = ( job ) => handlers.get( job.key ) ?? {};
	const done = ( job ) => {
		const handler = of( job );
		handlers.delete( job.key );
		return handler;
	};

	const packages = usePackageQueue( {
		credentials,
		path: ( job ) => of( job ).path ?? '',
		begin: ( job ) => of( job ).begin?.( job ),
		succeed: ( job, answer ) => done( job ).succeed?.( job, answer ),
		fail: ( job, error ) => done( job ).fail?.( job, error ),
		dropped: ( jobs ) => {
			// Each owner is told once, with its own jobs.
			const owners = new Map();
			for ( const job of jobs ) {
				const callback = done( job ).dropped;
				if ( callback ) {
					owners.set( callback, [ ...( owners.get( callback ) ?? [] ), job ] );
				}
			}
			owners.forEach( ( dropped, callback ) => callback( dropped ) );
		},
	} );

	return {
		busy: packages.busy,
		add( job, handler ) {
			if ( handlers.has( job.key ) ) {
				return false;
			}
			handlers.set( job.key, handler );
			const queued = packages.add( job );
			if ( ! queued ) {
				handlers.delete( job.key );
			}
			return queued;
		},
		reset() {
			handlers.clear();
			packages.reset();
		},
	};
}

/**
 * The run of one section of WordPress Updates. Call it in the page's `setup()`.
 *
 * @param {object} options
 * @param {import('vue').Ref<object|null>} options.section The section as the page data gives it.
 * @param {'plugins'|'themes'|'translations'} options.kind The section.
 * @param {object} options.queue The page's useUpdatesQueue().
 * @param {import('vue').Ref<object>} options.labels The page's `labels`.
 * @param {object} options.host What the page does with answers: `saved( answer )`,
 *        `menuCounts( counts )`, `follow( answer )`, `speak( text )`.
 * @return {{run: import('vue').ShallowRef<object|null>, shown: import('vue').ComputedRef<object|null>, start: Function, reset: Function}}
 *         `run`: null, or the run: `{ phase: 'running'|'done'|'failed', state, completeActions }`
 *         for plugins and themes, `{ phase, pending, results, log, lines }` for translations;
 *         `shown`: the section to show and run from (the last answer's, kept until new data;
 *         else the data's); `start( what )`: for
 *         plugins and themes the submitted keys, for translations translationBody()'s fields;
 *         `reset()`: the run and the answers' section go (new data).
 */
export function useSectionRun( { section, kind, queue, labels, host } ) {
	const run = shallowRef( null );
	// The section of the last answer; undefined until one came (null: WordPress gives none now).
	const fresh = shallowRef( undefined );
	let generation = 0;

	const shown = computed( () => ( fresh.value === undefined ? unref( section ) ?? null : fresh.value ) );
	const take = ( answer ) => {
		host.saved?.( answer );
		if ( answer?.menuCounts && typeof answer.menuCounts === 'object' ) {
			host.menuCounts?.( answer.menuCounts );
		}
		if ( answer && Object.prototype.hasOwnProperty.call( answer, 'section' ) ) {
			fresh.value = answer.section ?? null;
		}
	};

	// Plugins and themes ---------------------------------------------------------------------------

	const meta = KINDS[ kind ];
	// The rows shown: the last answer's section, until new data comes (reset()).
	const itemsOf = () => list( shown.value?.items );
	const slugOf = ( item ) => ( kind === 'plugins' ? text( item?.details?.slug ) : rowKey( kind, item ) );

	function setState( change ) {
		if ( ! run.value ) {
			return;
		}
		const state = change( run.value.state );
		const ended = summary( state ).ended;
		run.value = { ...run.value, state, phase: ended ? 'done' : 'running' };
	}

	const eventData = ( item ) => ( kind === 'plugins' ? { plugin: rowKey( kind, item ), slug: slugOf( item ) } : { slug: rowKey( kind, item ) } );

	function packageJob( item, at ) {
		const key = rowKey( kind, item );
		const name = text( item?.name );
		return {
			job: { kind: 'update', key: meta.prefix + key, body: { ...body( item.request ) } },
			handlers: {
				path: ROUTE + routeOf( item.request ),
				begin: () => {
					if ( at !== generation ) {
						return;
					}
					setState( ( state ) => begun( state, key ) );
					announce( meta.updating, eventData( item ), meta.type );
				},
				succeed: ( job, answer ) => {
					if ( at !== generation ) {
						return;
					}
					take( answer );
					if ( Array.isArray( answer?.completeActions ) ) {
						run.value = { ...run.value, completeActions: answer.completeActions };
					}
					setState( ( state ) => settled( state, key, { ok: true, log: answer?.log } ) );
					announce( meta.success, kind === 'plugins'
						? { update: 'plugin', ...eventData( item ), pluginName: text( answer?.pluginName ?? name ), oldVersion: text( answer?.oldVersion ), newVersion: text( answer?.newVersion ) }
						: { update: 'theme', slug: key, themeName: text( answer?.themeName ?? name ), oldVersion: text( answer?.oldVersion ), newVersion: text( answer?.newVersion ) }, meta.type );
				},
				fail: ( job, error ) => {
					if ( at !== generation ) {
						return;
					}
					const message = failureText( error );
					console.warn( kind === 'plugins' ? 'Could not update the plugin:' : 'Could not update the theme:', error );
					// The bulk skin shows an update that is already there as done, with the upgrader's text in its log.
					const upToDate = error?.code === UP_TO_DATE;
					setState( ( state ) => settled( state, key, upToDate ? { ok: true, log: [ ...strings( error?.data?.log ), message ] } : { ok: false, log: error?.data?.log, message } ) );
					announce( meta.failure, { update: meta.type, ...eventData( item ), ...( kind === 'plugins' ? { pluginName: text( error?.data?.pluginName ?? name ) } : {} ), errorCode: text( error?.code ), errorMessage: message }, meta.type );
				},
				dropped: ( jobs ) => {
					if ( at !== generation ) {
						return;
					}
					// As updates.js queued it: `{ action, data }` (classicJob()), once per job.
					for ( const dropped of jobs ) {
						announce( 'credential-modal-cancel', { ...dropped, body: { ...dropped.body, slug: slugOf( item ) } }, meta.type );
					}
					droppedItems( jobs.map( ( job ) => job.key.slice( meta.prefix.length ) ) );
				},
			},
		};
	}

	function droppedItems( keys ) {
		if ( ! run.value ) {
			return;
		}
		const started = run.value.state.items.some( ( item ) => keys.includes( item.key ) && item.phase === 'running' );
		const state = withoutItems( run.value.state, keys );
		if ( started ) {
			host.speak?.( __( 'Update canceled.', 'default' ) );
		}
		if ( state.items.every( ( item ) => item.phase === 'queued' ) ) {
			run.value = null;
			return;
		}
		setState( () => state );
	}

	function startPackages( keys ) {
		const chosen = itemsOf().filter( ( item ) => keys.includes( rowKey( kind, item ) ) && routeOf( item?.request ) !== '' );
		if ( chosen.length === 0 ) {
			return false;
		}
		const at = ++generation;
		run.value = {
			phase: 'running',
			state: runState( chosen.map( ( item ) => ( { key: rowKey( kind, item ), name: text( item.name ) } ) ) ),
			completeActions: list( unref( labels )?.completeActions?.[ kind ] ),
		};
		for ( const item of chosen ) {
			const { job, handlers } = packageJob( item, at );
			queue.add( job, handlers );
		}
		return true;
	}

	// Translations ---------------------------------------------------------------------------------

	function startTranslations( fields ) {
		const request = shown.value?.request;
		if ( routeOf( request ) === '' ) {
			return false;
		}
		const at = ++generation;
		const checked = list( fields?.checked );
		run.value = {
			phase: 'running',
			pending: itemsOf().filter( ( item ) => checked.includes( item?.id ) ).map( ( item ) => ( { id: item.id, name: text( item.name ), language: text( item.language ) } ) ),
			results: [],
			log: [],
			lines: [],
		};
		return queue.add( { kind: 'update', key: 'translations', body: { ...body( request ), translations: list( fields?.translations ), checked } }, {
			path: ROUTE + routeOf( request ),
			succeed: async ( job, answer ) => {
				if ( at !== generation ) {
					return;
				}
				if ( isRedirect( answer ) ) {
					host.saved?.( answer );
					run.value = null;
					// The queue is settled; once the leave warning has followed it off, the answer is followed.
					await nextTick();
					if ( at === generation ) {
						host.follow?.( answer );
					}
					return;
				}
				take( answer );
				run.value = { ...run.value, phase: 'done', results: list( answer?.results ).filter( ( result ) => typeof result?.title === 'string' ), log: strings( answer?.log ) };
			},
			fail: ( job, error ) => {
				if ( at !== generation ) {
					return;
				}
				console.warn( 'Could not update the translations:', error );
				run.value = { ...run.value, phase: 'failed', lines: [ ...strings( error?.data?.log ).map( ( markup ) => ( { markup } ) ), { text: failureText( error ) } ] };
			},
			dropped: () => {
				if ( at !== generation ) {
					return;
				}
				run.value = null;
				host.speak?.( __( 'Update canceled.', 'default' ) );
			},
		} );
	}

	return {
		run,
		shown,
		start: ( what ) => ( kind === 'translations' ? startTranslations( what ) : startPackages( list( what ) ) ),
		reset() {
			generation++;
			run.value = null;
			fresh.value = undefined;
		},
	};
}
