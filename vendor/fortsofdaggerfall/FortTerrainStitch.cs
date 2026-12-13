using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // 0.23.1 (owner: a see-through gap in the ground beside Tuskhold; fortseams probe): a fort's terrain tile and its neighbour can
    // disagree at their shared edge - the terrain generator's samples there differ by a few centimetres and Unity stores heights in
    // 15 cm steps, so the two sides land a step apart and a slit opens. A frame after a fort tile or one of its neighbours is
    // promoted (other mods may still rewrite heights during the event), the fort tile's edge takes its neighbour's heights.
    static class FortTerrainStitch
    {
        static HashSet<long> forts;
        static long Key(int x, int y) { return ((long)x << 32) | (uint)y; }
        internal static void Init()
        {
            DaggerfallTerrain.OnPromoteTerrainData += (terrain, data) =>
            {
                try { if (terrain != null && FortMod.Instance != null) FortMod.Instance.StartCoroutine(Later(terrain.MapPixelX, terrain.MapPixelY)); }
                catch (Exception e) { Debug.LogWarning("[Forts] Terrain stitch not scheduled: " + e.Message); }
            };
        }
        static IEnumerator Later(int x, int y)
        {
            yield return null;
            try
            {
                if (forts == null) forts = new HashSet<long>(FortMod.SiteIds.Select(id => { int m = FortMod.SiteMapId(id); return Key(m % 1000, m / 1000); }));
                foreach (var p in new[] { new Vector2Int(x, y), new Vector2Int(x - 1, y), new Vector2Int(x + 1, y), new Vector2Int(x, y - 1), new Vector2Int(x, y + 1) })
                    if (forts.Contains(Key(p.x, p.y))) Stitch(p.x, p.y);
            }
            catch (Exception e) { Debug.LogWarning("[Forts] Terrain stitch failed: " + e.Message); }
        }
        static Terrain Tile(int x, int y) { var o = GameManager.Instance.StreamingWorld.GetTerrainFromPixel(x, y); return o == null ? null : o.GetComponent<Terrain>(); }

        // Map Y grows southward: tile y-1 lies north (higher world z), so the fort's last row meets its first.
        internal static float Stitch(int fx, int fy)
        {
            var fort = Tile(fx, fy); if (fort == null || fort.terrainData == null) return 0;
            int res = fort.terrainData.heightmapResolution; float worst = 0;
            worst = Mathf.Max(worst, Edge(fort, Tile(fx + 1, fy), res, true, res - 1, 0));    // east: our last column, their first
            worst = Mathf.Max(worst, Edge(fort, Tile(fx - 1, fy), res, true, 0, res - 1));    // west
            worst = Mathf.Max(worst, Edge(fort, Tile(fx, fy - 1), res, false, res - 1, 0));   // north: our last row, their first
            worst = Mathf.Max(worst, Edge(fort, Tile(fx, fy + 1), res, false, 0, res - 1));   // south
            return worst;
        }
        static float Edge(Terrain fort, Terrain other, int res, bool column, int ours, int theirs)
        {
            if (other == null || other.terrainData == null || other.terrainData.heightmapResolution != res) return 0;
            var src = column ? other.terrainData.GetHeights(theirs, 0, 1, res) : other.terrainData.GetHeights(0, theirs, res, 1);
            var dst = column ? fort.terrainData.GetHeights(ours, 0, 1, res) : fort.terrainData.GetHeights(0, ours, res, 1);
            float fy = fort.transform.position.y, fh = fort.terrainData.size.y, oy = other.transform.position.y, oh = other.terrainData.size.y, worst = 0;
            for (int i = 0; i < res; i++)
            {
                int r = column ? i : 0, c = column ? 0 : i;
                float want = (src[r, c] * oh + oy - fy) / fh;   // the neighbour's world height, in our terrain's units
                float diff = Mathf.Abs(want - dst[r, c]) * fh;
                if (diff > worst) worst = diff;
                dst[r, c] = want;
            }
            if (worst < 0.001f) return 0;
            if (column) fort.terrainData.SetHeights(ours, 0, dst); else fort.terrainData.SetHeights(0, ours, dst);
            return worst;
        }
    }
}
