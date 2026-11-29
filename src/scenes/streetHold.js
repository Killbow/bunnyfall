let held = false;

/** @param {boolean} on @returns {boolean} */
export function holdStreet(on) {
  held = !!on;
  return held;
}

export const streetHeld = () => held;
