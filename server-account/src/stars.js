// @ts-check
// Starfall is retired (D-6 b): /v1/star/claim answers 410 (routes/playRoutes.js). The stars players held stay in
// stars_held and star_spoils, and the profile still reads the count.

const int = (v) => (Number.isSafeInteger(Number(v)) ? Number(v) : 0);

export async function starRecordOf({ db }, playerId) {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM stars_held WHERE account = ?1').bind(playerId).first();
  return { held: int(r?.n) };
}
