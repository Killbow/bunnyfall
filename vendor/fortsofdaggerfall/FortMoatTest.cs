using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortmoat" mode (0.18.0): visits moated forts and photographs the dug moats from the dry ground beside them.
    public static partial class FortSelfTest
    {
        static bool moatMode;
        static IEnumerator ExerciseMoats(FortMod host)
        {
            var gm = GameManager.Instance;
            yield return ArenaCanalReference(host);
            foreach (int id in new[] { 62031, 62044, 62024, 62028, 62039 })
            {
                DFLocation location;
                if (!host.Find(out location, id) || !host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id);
                if (fort == null || fort.MoatCells == 0) { Check(false, location.Name + ": moat built"); continue; }
                Check(!fort.GetComponentsInChildren<Transform>(true).Any(t => t.name == "Moat bank"), location.Name + ": no stone banks round the moat");
                // Wet spots by distance from the travel arrival, and a dry viewpoint 7 m off each on open ground.
                Vector3 arrival = fort.Point(fort.Arrival.x, 0, fort.Arrival.z);
                var wet = Enumerable.Range(0, 60 * 60).Select(i => fort.Point((i % 60 - 30) * 1.8f, 0, (i / 60 - 30) * 1.8f))
                    .Where(fort.IsMoat).OrderBy(p => Vector3.Distance(p, arrival)).ToList();
                var water = fort.GetComponentsInChildren<MeshFilter>().First(f => f.name == "Moat water").sharedMesh;
                float lowest = water.vertices.Min(v => v.y);
                Check(lowest < -0.2f, location.Name + ": the moat water lies below the fort's ground (lowest " + lowest.ToString("0.00") + " m)");
                int shots = 0;
                foreach (var target in new[] { wet.First(), wet[wet.Count / 3], wet[wet.Count * 2 / 3] })
                {
                    for (int a = 0; a < 16; a++)
                    {
                        Vector3 eye = target + Quaternion.Euler(0, a * 22.5f, 0) * Vector3.forward * 7f;
                        RaycastHit hit;
                        if (fort.IsMoat(eye) || !Physics.Raycast(eye + Vector3.up * 30, Vector3.down, out hit, 60, ~0, QueryTriggerInteraction.Ignore)) continue;
                        if (Mathf.Abs(fort.transform.InverseTransformPoint(hit.point).y) > 0.4f) continue;   // open ground, not a wall top
                        FortMod.Warp(hit.point + Vector3.up * 0.1f, 0);
                        yield return new WaitForSecondsRealtime(0.4f);
                        Vector3 to = target + Vector3.down * 0.3f - gm.MainCamera.transform.position;
                        Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                        yield return new WaitForSecondsRealtime(0.6f); yield return new WaitForEndOfFrame();
                        Shot("moat-" + location.Name.Replace(" Fort", "").Replace(' ', '-').ToLowerInvariant() + "-" + shots++);
                        break;
                    }
                }
                Check(shots > 0, location.Name + ": photographed the moat from dry ground (" + shots + " views)");
                // Native swimming on the sunken water, the swimmer held at its surface, and dry again back at the arrival point.
                var open = wet.FirstOrDefault(p => new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back }.All(d => fort.IsMoat(p + fort.transform.rotation * d * 1.8f)));
                FortMod.Warp((open == Vector3.zero ? wet.First() : open) + Vector3.up * 0.1f, 0);
                for (int frame = 0; frame < 300 && gm.PlayerMotor.OnExteriorWater != PlayerMotor.OnExteriorWaterMethod.Swimming; frame++) yield return null;
                yield return new WaitForSecondsRealtime(0.5f);
                float feet = fort.transform.InverseTransformPoint(gm.PlayerObject.transform.position).y - gm.PlayerController.height / 2;
                Check(gm.PlayerMotor.OnExteriorWater == PlayerMotor.OnExteriorWaterMethod.Swimming && feet > -0.75f && feet < -0.15f,
                    location.Name + ": swimming at the moat surface (" + gm.PlayerMotor.OnExteriorWater + ", feet " + feet.ToString("0.00") + " m)");
                FortMod.Warp(arrival + Vector3.up * 0.2f, fort.ArrivalYaw);
                yield return new WaitForSecondsRealtime(1.0f);
                Check(gm.PlayerMotor.OnExteriorWater == PlayerMotor.OnExteriorWaterMethod.None, location.Name + ": swimming ends on dry land");
            }
        }

        // Reference views of Arena in Daggerfall town canals, the look the owner asked the moats to follow.
        static IEnumerator ArenaCanalReference(FortMod host)
        {
            var gm = GameManager.Instance; var reader = DaggerfallWorkshop.DaggerfallUnity.Instance.ContentReader;
            foreach (string town in new[] { "Dragonstar", "Hegathe" })
            {
                DFLocation location = default(DFLocation); bool found = false;
                for (int r = 0; r < reader.MapFileReader.RegionCount && !found; r++)
                {
                    var region = reader.MapFileReader.GetRegion(r);
                    if (region.MapNames != null && region.MapNames.Contains(town)) found = reader.GetLocation(region.Name, town, out location);
                }
                if (!found) continue;
                gm.PlayerEnterExit.RespawnPlayer(location.Exterior.RecordElement.Header.X, location.Exterior.RecordElement.Header.Y, false, true);
                do { yield return null; } while (gm.PlayerEnterExit.IsRespawning);
                yield return new WaitForSecondsRealtime(4);
                var pixel = gm.PlayerGPS.CurrentMapPixel;
                var terrainObject = gm.StreamingWorld.GetTerrainFromPixel(pixel.X, pixel.Y);
                var terrain = terrainObject == null ? null : terrainObject.GetComponent<DaggerfallWorkshop.DaggerfallTerrain>();
                if (terrain == null || terrain.TileMap == null) continue;
                Vector3 origin = terrain.transform.position, player = gm.PlayerObject.transform.position; int shots = 0;
                System.Func<int, int, bool> water = (x, y) => x >= 0 && y >= 0 && x < 128 && y < 128 && terrain.TileMap[y * 128 + x].r == 0;
                var spots = Enumerable.Range(0, 128 * 128).Where(i => water(i % 128, i / 128) && !water(i % 128, i / 128 - 1) && water(i % 128, i / 128 + 1))
                    .OrderBy(i => Vector2.Distance(new Vector2(origin.x + (i % 128 + 0.5f) * 6.4f, origin.z + (i / 128 + 0.5f) * 6.4f), new Vector2(player.x, player.z))).Take(30).ToList();
                foreach (int i in spots)
                {
                    if (shots >= 2) break;
                    Vector3 target = origin + new Vector3((i % 128 + 0.5f) * 6.4f, 0, (i / 128 + 1.5f) * 6.4f);
                    Vector3 stand = origin + new Vector3((i % 128 + 0.5f) * 6.4f, 0, (i / 128 - 1.0f) * 6.4f);
                    RaycastHit hit, wet;
                    if (!Physics.Raycast(stand + Vector3.up * 200, Vector3.down, out hit, 400, ~0, QueryTriggerInteraction.Ignore) ||
                        !Physics.Raycast(target + Vector3.up * 200, Vector3.down, out wet, 400, ~0, QueryTriggerInteraction.Ignore) || hit.point.y - wet.point.y < 0.2f) continue;
                    FortMod.Warp(hit.point + Vector3.up * 0.1f, 0);
                    yield return new WaitForSecondsRealtime(0.6f);
                    Vector3 to = wet.point - gm.MainCamera.transform.position;
                    Face(Mathf.Atan2(to.x, to.z) * Mathf.Rad2Deg, -Mathf.Atan2(to.y, new Vector2(to.x, to.z).magnitude) * Mathf.Rad2Deg);
                    yield return new WaitForSecondsRealtime(0.6f); yield return new WaitForEndOfFrame();
                    Shot("arena-canal-" + town.ToLowerInvariant() + "-" + shots++);
                    Debug.Log("[Forts] Arena canal " + town + ": street " + hit.point.y.ToString("0.00") + " water " + wet.point.y.ToString("0.00") + " (" + wet.collider.name + ")");
                }
            }
        }
    }
}
