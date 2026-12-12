using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortseams" mode (0.23.1, owner: a see-through gap in the ground near Tuskhold and another fort): at each fort, compare the
    // ground height on both sides of every edge its terrain tile shares with its eight neighbours (a crack shows wherever they
    // differ), and log where the fort sits in its tile. Measures only.
    public static partial class FortSelfTest
    {
        static bool seamMode;

        static Terrain TileAt(int x, int y) { var o = GameManager.Instance.StreamingWorld.GetTerrainFromPixel(x, y); return o == null ? null : o.GetComponent<Terrain>(); }
        static float WorldHeight(Terrain t, Vector3 p) { return t.SampleHeight(p) + t.transform.position.y; }

        static IEnumerator ExerciseSeams(FortMod host)
        {
            var gm = GameManager.Instance; gm.PlayerEntity.GodMode = true;
            var forts = new List<int> { FortMainQuest.TuskFort };
            forts.AddRange(FortMod.SiteIds.Where(id => !forts.Contains(id)).OrderBy(id => id));   // every fort
            int cracked = 0;
            foreach (int fort in forts)
            {
                if (!host.Travel(fort).StartsWith("Travelling to")) continue;
                yield return Wait(host); yield return new WaitForSecondsRealtime(2f);
                var level = host.GetLevel(fort); int map = FortMod.SiteMapId(fort); int px = map % 1000, py = map / 1000;
                var mine = TileAt(px, py);
                if (mine == null || level == null) { Debug.Log("[Forts] SEAM " + FortMod.SiteName(fort) + ": no tile"); continue; }
                Vector3 o = mine.transform.position, size = mine.terrainData.size, c = level.transform.position;
                float dx = c.x - o.x, dz = c.z - o.z;
                Debug.Log("[Forts] SEAM " + FortMod.SiteName(fort) + ": fort centre " + dx.ToString("0") + "," + dz.ToString("0") + " m into its " + size.x.ToString("0") + " m tile (nearest edge " +
                    Mathf.Min(dx, size.x - dx, dz, size.z - dz).ToString("0") + " m)");
                // Shared edges: the neighbour tile on each side (DFU's map Y grows southward: tile y+1 lies at lower world z).
                var edges = new[] { new { n = TileAt(px - 1, py), a = new Vector3(o.x, 0, o.z), b = new Vector3(o.x, 0, o.z + size.z), side = "west" },
                    new { n = TileAt(px + 1, py), a = new Vector3(o.x + size.x, 0, o.z), b = new Vector3(o.x + size.x, 0, o.z + size.z), side = "east" },
                    new { n = TileAt(px, py + 1), a = new Vector3(o.x, 0, o.z), b = new Vector3(o.x + size.x, 0, o.z), side = "south" },
                    new { n = TileAt(px, py - 1), a = new Vector3(o.x, 0, o.z + size.z), b = new Vector3(o.x + size.x, 0, o.z + size.z), side = "north" } };
                var dt0 = mine.GetComponent<DaggerfallTerrain>();
                foreach (var e in edges)
                {
                    if (e.n == null) { Debug.Log("[Forts] SEAM   " + e.side + ": no neighbour tile streamed"); continue; }
                    float worst = 0; Vector3 at = Vector3.zero;
                    for (int i = 0; i <= 256; i++)
                    {
                        Vector3 p = Vector3.Lerp(e.a, e.b, i / 256f);
                        float d = Mathf.Abs(WorldHeight(mine, p) - WorldHeight(e.n, p));
                        if (d > worst) { worst = d; at = p; }
                    }
                    if (worst > 0.05f)
                    {
                        cracked++;
                        // Which side moved: each tile's edge against its own DFU samples, and what that neighbour holds.
                        var nd = e.n.GetComponent<DaggerfallTerrain>();
                        Vector3 local = at - e.n.transform.position; int nres = e.n.terrainData.heightmapResolution;
                        int nj = Mathf.Clamp(Mathf.RoundToInt(local.x / size.x * (nres - 1)), 0, nres - 1), ni = Mathf.Clamp(Mathf.RoundToInt(local.z / size.z * (nres - 1)), 0, nres - 1);
                        float nNow = e.n.terrainData.GetHeight(nj, ni), nSample = nd != null && nd.MapData.heightmapSamples != null ? nd.MapData.heightmapSamples[ni, nj] * size.y : float.NaN;
                        Vector3 mlocal = at - o; int mj = Mathf.Clamp(Mathf.RoundToInt(mlocal.x / size.x * (nres - 1)), 0, nres - 1), mi = Mathf.Clamp(Mathf.RoundToInt(mlocal.z / size.z * (nres - 1)), 0, nres - 1);
                        float mNow = mine.terrainData.GetHeight(mj, mi), mSample = dt0 != null && dt0.MapData.heightmapSamples != null ? dt0.MapData.heightmapSamples[mi, mj] * size.y : float.NaN;
                        Debug.Log("[Forts] SEAM     fort tile there " + mNow.ToString("0.000") + " (DFU sample " + mSample.ToString("0.000") + "), neighbour " + nd.MapPixelX + "," + nd.MapPixelY + " " + nNow.ToString("0.000") +
                            " (DFU sample " + nSample.ToString("0.000") + "); neighbour hasLocation=" + (nd != null && nd.MapData.hasLocation) + " " + (nd != null ? nd.MapData.mapRegionIndex + "/" + nd.MapData.mapLocationIndex : "") +
                            " location rect " + (nd != null ? nd.MapData.locationRect.ToString() : ""));
                    }
                    Debug.Log("[Forts] SEAM   " + e.side + " edge: worst height mismatch " + worst.ToString("0.000") + " m at " + (at.x - o.x).ToString("0") + "," + (at.z - o.z).ToString("0") + (worst > 0.05f ? "  <-- CRACK" : ""));
                }
                // Did anything change the fort tile's heights from what DFU generated (its stored samples)?
                var dt = mine.GetComponent<DaggerfallTerrain>(); var samples = dt == null ? null : dt.MapData.heightmapSamples;
                if (samples != null)
                {
                    int res = mine.terrainData.heightmapResolution; var h = mine.terrainData.GetHeights(0, 0, res, res);
                    float worst = 0; int wi = 0, wj = 0;
                    for (int i = 0; i < res; i++) for (int j = 0; j < res; j++) { float d = Mathf.Abs(h[i, j] - samples[i, j]); if (d > worst) { worst = d; wi = i; wj = j; } }
                    Debug.Log("[Forts] SEAM   heights vs DFU's samples: worst " + (worst * size.y).ToString("0.00") + " m at row " + wi + ", col " + wj + " of " + res);
                }
            }
            Check(cracked == 0, "seam probe: no fort tile edge is cracked (" + cracked + " found; see SEAM lines)");
        }
    }
}
