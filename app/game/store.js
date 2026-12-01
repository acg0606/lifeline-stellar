const key = 'lifeline.vila.v1';
const empty = {
  owner: '',
  donor: '',
  own: null,
  example: null,
  incoming: null,
  sound: false,
};
export function load() {
  const raw = localStorage.getItem(key);
  return raw ? { ...empty, ...JSON.parse(raw) } : { ...empty };
}
export async function change(edit) {
  const save = () => {
    const next = edit(load());
    localStorage.setItem(key, JSON.stringify(next));
    return next;
  };
  return navigator.locks ? navigator.locks.request(key, save) : save();
}
export function watch(fn) {
  const listener = (e) => {
    if (e.key === key) fn(load());
  };
  addEventListener('storage', listener);
  return () => removeEventListener('storage', listener);
}
