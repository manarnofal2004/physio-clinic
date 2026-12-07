import type { QueryClient, QueryKey } from "@tanstack/react-query";

// A cached list is either the items themselves or a page of them ({ data: [...] }).
type CachedList<T> = T[] | { data: T[] } | undefined;

// An "optimistic" change: the item changes on screen at once, before the server
// answers, so a switch or an arrow reacts the moment it is clicked. Returns a function
// that puts every list back as it was, for when the request fails. The mutation still
// refreshes the lists afterwards (onSettled), so the screen ends up as the server has it.
export async function changeCachedItem<T extends { id: string }>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  id: string,
  change: (item: T) => T,
  sort?: (a: T, b: T) => number,
): Promise<() => void> {
  // A refresh still on its way would overwrite the change with the old data.
  await queryClient.cancelQueries({ queryKey });
  const before = queryClient.getQueriesData<CachedList<T>>({ queryKey });

  const update = (list: T[]) => {
    const changed = list.map((item) => (item.id === id ? change(item) : item));
    return sort ? changed.toSorted(sort) : changed;
  };
  queryClient.setQueriesData<CachedList<T>>({ queryKey }, (old) => {
    if (Array.isArray(old)) return update(old);
    if (old && Array.isArray(old.data)) return { ...old, data: update(old.data) };
    return old; // something else under the same key (a photo, a count): leave it
  });

  return () => before.forEach(([key, data]) => queryClient.setQueryData(key, data));
}
