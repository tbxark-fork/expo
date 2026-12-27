/**
 * Copyright © 2026 650 Industries.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export interface GraphUpdateBundlerLike<
  TRevision extends { graph: object; graphId: string } = { graph: object; graphId: string },
  TResult = unknown,
> {
  updateGraph(revision: TRevision, reset: boolean): Promise<TResult>;
}

type GraphUpdateErrorListener = (graphId: string, graph: object) => void;

const graphUpdateErrorListeners = new WeakMap<object, Set<GraphUpdateErrorListener>>();

/**
 * Serialize `IncrementalBundler.updateGraph()` per graph object across direct, HTTP, and HMR
 * callers. Metro's `DeltaCalculator.getDelta()` awaits its active build promise once (`if` rather
 * than `while`), so a third caller can otherwise take empty pending-file sets while a second
 * caller is still transforming or failing on an edit.
 */
export function serializeMetroGraphUpdates<
  TRevision extends { graph: object; graphId: string },
  TResult,
>(bundler: GraphUpdateBundlerLike<TRevision, TResult>): void {
  if (graphUpdateErrorListeners.has(bundler)) {
    return;
  }

  const listeners = new Set<GraphUpdateErrorListener>();
  graphUpdateErrorListeners.set(bundler, listeners);

  const queues = new WeakMap<object, Promise<void>>();
  const latestRevisions = new WeakMap<object, TRevision>();
  const originalUpdateGraph = bundler.updateGraph.bind(bundler);

  bundler.updateGraph = async (revision: TRevision, reset: boolean): Promise<TResult> => {
    const graph = revision.graph;
    const previous = queues.get(graph) ?? Promise.resolve();
    const { promise: current, resolve: release } = Promise.withResolvers<void>();
    const tail = previous.then(() => current);
    queues.set(graph, tail);

    await previous;
    try {
      // Carry forward the latest revision produced for this graph object so queued callers never
      // pass an already-deleted revision ID back into Metro's IncrementalBundler.updateGraph() or
      // await a replacement graph registered under the same graphId
      const activeRevision = latestRevisions.get(graph) ?? revision;
      const result = await originalUpdateGraph(activeRevision, reset);
      const updatedRevision = (result as { revision?: TRevision } | null | undefined)?.revision;
      if (updatedRevision && updatedRevision.graph === graph) {
        latestRevisions.set(graph, updatedRevision);
      }
      return result;
    } catch (e) {
      // Notify subscribers before releasing the queue in case the update mutated the graph and
      // then threw before publishing a new revision ID
      for (const listener of listeners) {
        listener(revision.graphId, graph);
      }
      throw e;
    } finally {
      release();
      if (queues.get(graph) === tail) {
        queues.delete(graph);
      }
    }
  };
}

/** Subscribe to failed `updateGraph()` calls on a bundler wrapped with `serializeMetroGraphUpdates`. */
export function onMetroGraphUpdateError(
  bundler: object,
  listener: GraphUpdateErrorListener
): () => void {
  const listeners = graphUpdateErrorListeners.get(bundler);
  if (!listeners) {
    return (): void => {};
  }
  listeners.add(listener);
  return (): void => {
    listeners.delete(listener);
  };
}
