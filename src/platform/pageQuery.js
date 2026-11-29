// @ts-check
/** @type {string|null} */
let _search = null;
/** @type {URLSearchParams|null} */
let _params = null;

/** @param {string} search */
function parsed(search) {
  if (_params === null || search !== _search) {
    _params = new URLSearchParams(search);
    _search = search;
  }
  return _params;
}

/**
 * @param {string} name
 * @param {string} [search]
 * @returns {string|null}
 */
export function pageParam(name, search = globalThis.location?.search ?? '') {
  return parsed(search).get(name);
}

/**
 * @param {string} name
 * @param {string} [search]
 * @returns {boolean}
 */
export function pageHas(name, search = globalThis.location?.search ?? '') {
  return parsed(search).has(name);
}
