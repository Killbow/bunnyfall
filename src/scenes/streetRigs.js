// @ts-check
export function createStreetRigs(d) {
  return {
    indoorFrame() {
      d.livingRoads()?.clear();
      d.familyStreet()?.clear();
      d.folkStreet.destroy();
      d.streetPeople.destroy();
      d.standingHorses.destroy();
    },
  };
}
