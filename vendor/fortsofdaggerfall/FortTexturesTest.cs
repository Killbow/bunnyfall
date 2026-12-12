using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "forttextures" mode (1.0.4): short check for HD texture packs - the import itself, then one keep and one town fort, every
    // fort surface textured, with a screenshot each. FORTS_TEST_SITES (ids or names, comma separated) narrows the long modes.
    public static partial class FortSelfTest
    {
        static bool texturesMode, groundMode, texDumpMode, daedricMode, orcMode, wallsMode, laddersMode, pensMode;
        static string OnlySites { get { return System.Environment.GetEnvironmentVariable("FORTS_TEST_SITES"); } }
        static bool Only(int id)
        {
            if (string.IsNullOrEmpty(OnlySites)) return true;
            string name = FortMod.SiteName(id) ?? "";
            return OnlySites.Split(',').Select(x => x.Trim()).Any(x => x == id.ToString() || (x.Length > 2 && name.IndexOf(x, System.StringComparison.OrdinalIgnoreCase) >= 0));
        }

        static void CheckHdTextures()
        {
            // 1.0.4 (owner): fort walls take an HD texture pack's replacement, as DFU's models do. A loose 171_0 (wood) stands in for the
            // pack for one call and is gone again at once - nothing yields in between, so the owner's game never keeps it.
            string file = System.IO.Path.Combine(Application.streamingAssetsPath, "Textures/171_0-0.png"); bool had = System.IO.File.Exists(file);
            bool imported, after = false; Texture2D hd;
            if (!had) { System.IO.Directory.CreateDirectory(System.IO.Path.GetDirectoryName(file)); System.IO.File.WriteAllBytes(file, new Texture2D(96, 97).EncodeToPNG()); }
            try { hd = DungeonSystems.DungeonArt.Vanilla(171, 0, 0, out imported); }
            finally { if (!had) System.IO.File.Delete(file); }
            Texture2D plain = had ? null : DungeonSystems.DungeonArt.Vanilla(171, 0, 0, out after);
            Check(imported && (had || (hd.width == 96 && hd.height == 97 && !after && plain != null && plain.width != 96)),
                "fort surfaces use an HD pack's texture when one replaces the vanilla one (" + (hd == null ? "none" : hd.width + "x" + hd.height) + ", vanilla " + (plain == null ? "-" : plain.width + "x" + plain.height) + ")");
        }

        static IEnumerator ExerciseTextures(FortMod host)
        {
            CheckHdTextures();
            int town = Enumerable.Range(FortMod.CampaignFirstId, FortMod.CampaignLastId - FortMod.CampaignFirstId + 1)
                .FirstOrDefault(i => { DFLocation l; return host.Find(out l, i) && !l.HasDungeon; });
            foreach (int id in new[] { FortMod.LocationId, town }.Where(i => i != 0 && Only(i)))
            {
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id); string name = FortMod.SiteName(id);
                Check(fort != null, name + " builds");
                if (fort == null) continue;
                var bare = fort.GetComponentsInChildren<MeshRenderer>().Where(r => r.enabled && r.GetComponent<MeshFilter>() != null && r.sharedMaterial != null &&
                    r.sharedMaterial.shader.name == "Daggerfall/Default" && r.sharedMaterial.mainTexture == null && r.sharedMaterial.color.maxColorComponent > 0.05f).Select(r => r.name).Distinct().ToArray();
                Check(bare.Length == 0, name + ": every fort surface has a texture, black openings aside (" + (bare.Length == 0 ? "all" : "bare: " + string.Join(", ", bare.Take(8).ToArray())) + ")");
                FortMod.Warp(fort.Point(fort.Arrival.x, 0.2f, fort.Arrival.z), fort.ArrivalYaw); Face(fort.ArrivalYaw, 4);
                yield return new WaitForSecondsRealtime(0.8f); yield return new WaitForEndOfFrame(); Shot("textures-" + id);
                // 1.0.5: stone wall walks, and the tower merlons opened where a walk comes onto them.
                var deck = fort.GetComponentsInChildren<Renderer>(true).FirstOrDefault(r => r.name == "Wall gallery deck");
                Debug.Log("[Forts] " + name + ": gallery cells " + fort.GalleryCells + ", merlons opened " + fort.MerlonsOpened);
                if (deck != null)
                {
                    var b = deck.bounds; bool alongX = b.size.x > b.size.z;
                    Vector3 end = alongX ? new Vector3(b.min.x + 0.8f, b.max.y + 0.1f, b.center.z) : new Vector3(b.center.x, b.max.y + 0.1f, b.min.z + 0.8f);
                    float yaw = alongX ? 90 : 0;
                    yield return Look(end, yaw, 6, "textures-" + id + "-wallwalk");
                    yield return Look(end + (alongX ? Vector3.right : Vector3.forward) * (Mathf.Max(b.size.x, b.size.z) - 1.6f), yaw + 180, 6, "textures-" + id + "-wallwalk-back");
                }
            }
        }

        // "fortground" mode (1.0.5): Highbarrow, Rookwatch and the Daedric forts (or FORTS_TEST_SITES): dug ground around a moat or
        // spike pit is covered back at the fort's level, and no rock or mound outside the walls floats over the land.
        static IEnumerator ExerciseGround(FortMod host)
        {
            var ids = FortMod.SiteIds.Where(i => string.IsNullOrEmpty(OnlySites) ? (i == FortMod.LocationId || FortMod.SiteName(i) == "Fort Highbarrow" || IsDaedric(host, i)) : Only(i)).ToArray();
            foreach (int id in ids)
            {
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host); yield return new WaitForSecondsRealtime(1f);
                var fort = host.GetLevel(id); string name = FortMod.SiteName(id);
                if (fort == null || fort.ExteriorTerrain == null) { Check(false, name + " builds on its terrain"); continue; }
                var ground = fort.ExteriorTerrain.GetComponent<Terrain>(); int open = 0, dug = 0; string first = "";
                float reach = Mathf.Max(fort.HalfX, fort.HalfZ) + 26;
                for (float x = -reach; x <= reach; x += 1f)
                    for (float z = -reach; z <= reach; z += 1f)
                    {
                        Vector3 p = fort.transform.TransformPoint(new Vector3(x, 0, z));
                        float t = ground.SampleHeight(p) + ground.transform.position.y, want = fort.MoatGroundWorldY(p, t);
                        if (want - t < 0.05f) continue;
                        dug++; RaycastHit hit;
                        if (Physics.Raycast(new Vector3(p.x, want + 0.6f, p.z), Vector3.down, out hit, 1f, ~0, QueryTriggerInteraction.Ignore) && !(hit.collider is TerrainCollider)) continue;
                        if (open++ == 0) first = new Vector3(x, 0, z).ToString("F0");
                    }
                Check(open == 0, name + ": dug ground round its moat or pit is covered (" + dug + " dug points, " + open + " open" + (open > 0 ? ", first at " + first : "") + ")");
                int floating = 0, settled = 0; string which = "";
                foreach (var pair in fort.RmbOutside)
                {
                    if (pair.Key == null) continue; settled++;
                    var rs = pair.Key.GetComponentsInChildren<Renderer>(); if (rs.Length == 0) continue;
                    var b = rs[0].bounds; foreach (var r in rs.Skip(1)) b.Encapsulate(r.bounds);
                    float under = float.MaxValue;
                    foreach (var c in new[] { b.center, b.center + new Vector3(b.extents.x * 0.9f, 0, 0), b.center - new Vector3(b.extents.x * 0.9f, 0, 0), b.center + new Vector3(0, 0, b.extents.z * 0.9f), b.center - new Vector3(0, 0, b.extents.z * 0.9f) })
                        under = Mathf.Min(under, fort.MoatGroundWorldY(c, ground.SampleHeight(c) + ground.transform.position.y));
                    if (b.min.y > under + 0.05f) { floating++; if (which.Length < 80) which += pair.Key.name + " " + (b.min.y - under).ToString("0.00") + " m; "; }
                }
                Check(floating == 0, name + ": " + settled + " rocks and mounds outside sit on the land" + (floating > 0 ? " (floating: " + which + ")" : ""));
                FortMod.Warp(fort.Point(fort.Arrival.x, 0.2f, fort.Arrival.z), fort.ArrivalYaw); Face(fort.ArrivalYaw + 180, 6);
                yield return new WaitForSecondsRealtime(0.6f); yield return new WaitForEndOfFrame(); Shot("ground-" + id);
            }
        }
        static bool IsDaedric(FortMod host, int id) { return ScenarioOf(host, id) == "Daedric"; }
        static string ScenarioOf(FortMod host, int id)
        {
            var a = FortMod.SiteAsset(id); var text = a == null ? null : host.Assets.GetAsset<TextAsset>(a);
            if (text == null) return null;
            var m = System.Text.RegularExpressions.Regex.Match(text.text, @"""Scenario""\s*:\s*""([A-Za-z]+)"""); return m.Success ? m.Groups[1].Value : null;
        }

        // "forttexdump" (dev, 1.0.5): contact sheets of the vanilla texture archives (records 0-5 of each, DFU's own reader, no HD
        // replacements) into PortableAppdata/FortsSelfTest/texdump-<first>.png, 40 archives a sheet, for picking fort textures.
        static IEnumerator DumpTextures()
        {
            var reader = DaggerfallWorkshop.DaggerfallUnity.Instance.MaterialReader.TextureReader; const int T = 64, per = 40, cols = 6;
            string dir = System.IO.Path.Combine(DaggerfallWorkshop.DaggerfallUnity.Settings.PersistentDataPath, "FortsSelfTest"); System.IO.Directory.CreateDirectory(dir);   // the portable test game's own folder
            int sheets = 0;
            for (int first = 0; first < 520; first += per)
            {
                var sheet = new Texture2D(cols * T, per * T, TextureFormat.RGBA32, false); var clear = new Color32[cols * T * per * T];
                for (int i = 0; i < clear.Length; i++) clear[i] = new Color32(40, 40, 40, 255);
                sheet.SetPixels32(clear); bool any = false;
                for (int a = first; a < first + per; a++)
                    for (int r = 0; r < cols; r++)
                    {
                        Texture2D t = null;
                        try { var st = new DaggerfallWorkshop.GetTextureSettings { archive = a, record = r, stayReadable = true }; t = reader.GetTexture2D(st).albedoMap; } catch { }
                        if (t == null) continue; any = true;
                        var rt = RenderTexture.GetTemporary(T, T); Graphics.Blit(t, rt); var prev = RenderTexture.active; RenderTexture.active = rt;
                        var small = new Texture2D(T, T, TextureFormat.RGBA32, false); small.ReadPixels(new Rect(0, 0, T, T), 0, 0); small.Apply();
                        RenderTexture.active = prev; RenderTexture.ReleaseTemporary(rt);
                        sheet.SetPixels(r * T, (per - 1 - (a - first)) * T, T, T, small.GetPixels()); Object.Destroy(small); Object.Destroy(t);
                    }
                if (any) { sheet.Apply(); System.IO.File.WriteAllBytes(System.IO.Path.Combine(dir, "texdump-" + first.ToString("000") + ".png"), sheet.EncodeToPNG()); sheets++; }
                Object.Destroy(sheet); yield return null;
            }
            Check(sheets > 0, "texture dump: " + sheets + " sheets");
        }

        // "fortdaedric" review (1.0.5): one Daedric ruin (the first, or FORTS_TEST_SITES) from the air, the approach, the gate, the
        // shrine and each tower: FortsSelfTest/daedric-<id>-*.png. Checks nothing floats: every Daedric piece rests on something.
        static IEnumerator ExerciseDaedric(FortMod host, string scenario = "Daedric")
        {
            var gm = GameManager.Instance;
            var ids = FortMod.SiteIds.Where(i => ScenarioOf(host, i) == scenario && Only(i)).Take(string.IsNullOrEmpty(OnlySites) ? 1 : 15).ToArray();
            foreach (int id in ids)
            {
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
                var fort = host.GetLevel(id); if (fort == null) { Check(false, FortMod.SiteName(id) + " builds"); continue; }
                string tag = scenario.ToLowerInvariant() + "-" + id;
                if (scenario == "OrcHold")
                {
                    Check(fort.Longhouse != null && fort.OrcTrunks > 100 && fort.OrcBonfire != null && fort.OrcGuardTower != null, FortMod.SiteName(id) + ": orc hold with longhouse, " + fort.OrcTrunks + " trunks, " + fort.OrcWalkways + " walkways");
                    var chestsHigh = fort.GetComponentsInChildren<DaggerfallWorkshop.DaggerfallLoot>().Where(l => { RaycastHit hit; return !Physics.Raycast(l.transform.position + Vector3.up * 0.3f, Vector3.down, out hit, 0.8f, ~0, QueryTriggerInteraction.Ignore); }).Select(l => l.name).ToArray();
                    Check(chestsHigh.Length == 0, FortMod.SiteName(id) + ": no chest floats (" + string.Join(", ", chestsHigh) + ")");
                    // No gaps: every wall cell of the plan away from the gates has something solid at knee height.
                    var gates = fort.Plan.Buildings.Where(b => b.Kind >= 40 && b.Kind <= 43).ToList(); var holes = new List<string>();
                    for (int i = 0; i < fort.Plan.Cells.Length; i++)
                    {
                        int k = fort.Plan.Cells[i]; if (!(k >= 10 && k <= 13)) continue;   // the wall line (tower spots are checked at their centres)
                        int x = i % fort.Plan.Width, z = i / fort.Plan.Width;
                        if (gates.Any(g => x >= g.X - 1 && x < g.X + g.Width + 1 && z >= g.Z - 1 && z < g.Z + g.Depth + 1)) continue;
                        Vector3 p = fort.Point(x * fort.Plan.Cell - fort.HalfX + fort.Plan.Cell / 2, 0.9f, z * fort.Plan.Cell - fort.HalfZ + fort.Plan.Cell / 2);
                        if (Physics.OverlapBox(p, new Vector3(0.9f, 0.3f, 0.9f), fort.transform.rotation, ~0, QueryTriggerInteraction.Ignore).Length == 0) holes.Add(x + "," + z);
                    }
                    foreach (var tw in fort.Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
                    {
                        Vector3 p = fort.Point((tw.X + tw.Width / 2f) * fort.Plan.Cell - fort.HalfX, 0.9f, (tw.Z + tw.Depth / 2f) * fort.Plan.Cell - fort.HalfZ);
                        if (Physics.OverlapBox(p, new Vector3(0.9f, 0.3f, 0.9f), fort.transform.rotation, ~0, QueryTriggerInteraction.Ignore).Length == 0) holes.Add("tower " + tw.X + "," + tw.Z);
                    }
                    Check(holes.Count == 0 && fort.Plan.Paths.Length == 0, FortMod.SiteName(id) + ": the palisade has no gaps, no paths (" + holes.Count + " open cells" + (holes.Count > 0 ? ": " + string.Join(" ", holes.Take(10).ToArray()) : "") + ")");
                }
                else Check(fort.DaedricTowers >= 4 && fort.CellarDoor != null, FortMod.SiteName(id) + ": a Daedric ruin with " + fort.DaedricTowers + " towers, " + fort.DaedricWallStretches + " wall stretches, " + fort.DaedricCorpses + " corpses");
                // Nothing floats: below each piece's lowest point there is something within 0.25 m (ground, plinth or the piece under it).
                var floating = fort.GetComponentsInChildren<Renderer>().Where(r => r.enabled && (r.name.StartsWith("Daedric") || r.name.StartsWith("Orc ")) && !r.name.Contains("fire") && !r.name.Contains("flame") && !r.name.Contains("roof") && !r.name.Contains("window") && !r.name.Contains("tip") && !r.name.Contains("log") && !new[] { " fin", " claw", " horn", " crescent", " rib", " tusk", " deck", " soffit", " top" }.Any(k => r.name.Contains(k))).Where(r =>
                {
                    var b = r.bounds; RaycastHit hit; var col = r.GetComponent<Collider>(); bool was = col != null && col.enabled; if (was) col.enabled = false;
                    bool sits = Physics.Raycast(new Vector3(b.center.x, b.min.y + 0.05f, b.center.z), Vector3.down, out hit, 0.35f, ~0, QueryTriggerInteraction.Ignore) ||
                        Physics.OverlapBox(b.center, b.extents * 1.02f + Vector3.one * 0.03f, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore).Length > 0;
                    if (was) col.enabled = true; return !sits;
                }).Select(r => r.name + "@" + fort.transform.InverseTransformPoint(r.bounds.center).ToString("F1")).ToArray();
                Check(floating.Length == 0, FortMod.SiteName(id) + ": no piece floats (" + floating.Length + (floating.Length > 0 ? ": " + string.Join("; ", floating.Take(6).ToArray()) : "") + ")");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                float hx = fort.HalfX, hz = fort.HalfZ; Vector3 centre = fort.Point(0, 3, 0);
                foreach (var corner in new[] { new Vector2(1, -1), new Vector2(-1, 1) })
                {
                    Vector3 air = fort.Point(corner.x * (hx + 18), 26, corner.y * (hz + 20));
                    yield return Look(air, YawTo(air, centre), 30, tag + "-air" + (corner.x > 0 ? "1" : "2"));
                }
                Vector3 front = fort.transform.TransformPoint(fort.Arrival + (fort.Arrival - fort.Courtyard).normalized * 6) + Vector3.up * 0.2f;
                yield return Look(front, YawTo(front, fort.transform.TransformPoint(fort.Courtyard) + Vector3.up * 3), -4, tag + "-approach");
                Vector3 yard = fort.transform.TransformPoint(fort.Courtyard) + Vector3.up * 0.2f, shrine = fort.transform.TransformPoint(fort.KeepTop);
                yield return Look(yard, YawTo(yard, shrine), 4, tag + "-shrine");
                Vector3 back = fort.transform.TransformPoint(fort.KeepTop) + Vector3.up * 0.2f;
                yield return Look(back, YawTo(back, fort.transform.TransformPoint(fort.Arrival)), 2, tag + "-from-shrine");
                if (scenario == "OrcHold" && fort.Longhouse != null)
                {
                    Vector3 door = fort.transform.TransformPoint(fort.KeepFoot) + Vector3.up * 0.2f;
                    yield return Look(door, YawTo(door, fort.transform.TransformPoint(fort.KeepFoot - fort.LonghouseFront * 6)), 0, tag + "-inside");
                    Vector3 upstairs = fort.transform.TransformPoint(fort.KeepTop) + Vector3.up * 0.2f;
                    yield return Look(upstairs, YawTo(upstairs, fort.transform.TransformPoint(fort.KeepTop + Quaternion.Euler(0, 60, 0) * -fort.LonghouseFront * 5)), 0, tag + "-throne");
                    Vector3 walk = fort.transform.TransformPoint(fort.Courtyard + Vector3.up * 2.6f + (fort.Arrival - fort.Courtyard).normalized * 4.4f);
                    yield return Look(walk, YawTo(walk, centre), 8, tag + "-from-walk");
                    continue;
                }
                int t = 0;
                foreach (var b in fort.Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 34))
                {
                    Vector3 c = fort.Point(b.X * fort.Plan.Cell - hx + b.Width * fort.Plan.Cell / 2, 0, b.Z * fort.Plan.Cell - hz + b.Depth * fort.Plan.Cell / 2);
                    Vector3 eye = Vector3.Lerp(c, centre, 0.45f); eye.y = c.y + 1.6f;
                    yield return Look(eye, YawTo(eye, c), -18, tag + "-tower" + (++t));
                }
            }
        }

        // "fortwalls" (1.0.5, owner): every tower and gatehouse top is reachable along the wall walks from every other. A walker
        // starts on one tower deck and steps 0.45 m at a time over tops between 4.5 m and 9 m (risers up to 0.55 m, nothing at knee or
        // chest height); every top it never reaches is reported. All stone forts, or FORTS_TEST_SITES.
        internal static List<string> UnreachedTops(FortLevel fort)
        {
            var tops = fort.Plan.Buildings.Where(b => (b.Kind >= 30 && b.Kind <= 34) || (b.Kind >= 40 && b.Kind <= 43)).ToList();
            System.Func<FortBuilding, Vector3> centre = b => new Vector3((b.X + b.Width / 2f) * fort.Plan.Cell - fort.HalfX, 0, (b.Z + b.Depth / 2f) * fort.Plan.Cell - fort.HalfZ);
            System.Func<Vector3, RaycastHit?> ground = local =>
            {
                RaycastHit hit; var w = fort.transform.TransformPoint(local);
                if (!Physics.Raycast(w, -fort.transform.up, out hit, 1.6f, ~0, QueryTriggerInteraction.Ignore) || hit.normal.y < 0.6f) return null;
                return hit;
            };
            var decks = new Dictionary<FortBuilding, Vector3>();
            foreach (var b in tops)
            {
                RaycastHit hit; var c = centre(b);
                foreach (var o in new[] { Vector3.zero, new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1) })
                    if (Physics.Raycast(fort.transform.TransformPoint(c + o * 1.2f + Vector3.up * 14), -fort.transform.up, out hit, 14, ~0, QueryTriggerInteraction.Ignore))
                    { var y = fort.transform.InverseTransformPoint(hit.point).y; if (y > 4.5f && y < 9.5f) { decks[b] = c + o * 1.2f + Vector3.up * y; break; } }
            }
            var missing = new List<string>(); if (decks.Count < 2) return missing;
            const float step = 0.45f;
            System.Func<Vector3, Vector3Int> key = p => new Vector3Int(Mathf.RoundToInt(p.x / step), Mathf.RoundToInt(p.y / 0.4f), Mathf.RoundToInt(p.z / step));
            var dirs = new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back };
            // Tops are only expected to join where the plan joins them with wall (a moat or a cliff may stand in for a stretch):
            // group the wall, tower and gate cells into connected runs and walk each run from one of its own walk cells.
            int W = fort.Plan.Width, D = fort.Plan.Depth; var group = new int[W * D]; int groups = 0;
            System.Func<int, bool> solid = i => { int k = fort.Plan.Cells[i]; return ((k >= 10 && k <= 13) && !fort.RottenWalkCell(i % W, i / W)) || (k >= 30 && k <= 43); };   // a rotten stretch is a trap, not a way
            for (int i = 0; i < W * D; i++)
            {
                if (!solid(i) || group[i] != 0) continue; groups++; var q = new Queue<int>(); q.Enqueue(i); group[i] = groups;
                while (q.Count > 0) { int j = q.Dequeue(), x = j % W, z = j / W;
                    foreach (var n in new[] { x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, z > 0 ? j - W : -1, z < D - 1 ? j + W : -1 })
                        if (n >= 0 && group[n] == 0 && solid(n)) { group[n] = groups; q.Enqueue(n); } }
            }
            var seen = new HashSet<Vector3Int>();
            for (int gid = 1; gid <= groups; gid++)
            {
                var mine = decks.Keys.Where(t => group[t.Z * W + t.X] == gid).ToList(); if (mine.Count < 2) continue;
                Vector3? start = null;
                for (int i = 0; i < fort.Plan.Cells.Length && start == null; i++)
                {
                    if (group[i] != gid || (fort.Plan.Cells[i] != 10 && fort.Plan.Cells[i] != 12)) continue;
                    var c0 = new Vector3((i % W + 0.5f) * fort.Plan.Cell - fort.HalfX, 7.4f, (i / W + 0.5f) * fort.Plan.Cell - fort.HalfZ);
                    var g0 = ground(c0); if (!g0.HasValue || g0.Value.collider.name.Contains("merlon") || g0.Value.collider.name.Contains("allista")) continue;
                    var q0 = fort.transform.InverseTransformPoint(g0.Value.point); if (q0.y > 4.5f && q0.y < 6.5f) start = q0;
                }
                if (start == null) start = decks[mine[0]];
                var queue = new Queue<Vector3>(); queue.Enqueue(start.Value); seen.Add(key(start.Value)); int cap = seen.Count + 60000;
                while (queue.Count > 0 && seen.Count < cap)
                {
                    var p = queue.Dequeue();
                    foreach (var d in dirs)
                    {
                        var wp = fort.transform.TransformPoint(p); var wd = fort.transform.TransformDirection(d);
                        if (Physics.Raycast(wp + fort.transform.up * 0.7f, wd, step, ~0, QueryTriggerInteraction.Ignore) || Physics.Raycast(wp + fort.transform.up * 1.4f, wd, step, ~0, QueryTriggerInteraction.Ignore)) continue;
                        var g = ground(p + d * step + Vector3.up * 0.9f); if (!g.HasValue) continue;
                        var q = fort.transform.InverseTransformPoint(g.Value.point);
                        if (q.y < 2.5f || q.y > 9.5f || Mathf.Abs(q.y - p.y) > 0.55f) continue;   // 2.5: low town walls count
                        if (seen.Add(key(q))) queue.Enqueue(q);
                    }
                }
            }
            var expected = new HashSet<FortBuilding>(decks.Keys.Where(t => decks.Keys.Count(o => group[o.Z * W + o.X] == group[t.Z * W + t.X]) >= 2));
            foreach (var pair in decks)
            {
                var b = pair.Key; var c = centre(b); if (!expected.Contains(b)) continue; float hx = b.Width * fort.Plan.Cell / 2, hz = b.Depth * fort.Plan.Cell / 2;
                bool reached = seen.Any(k => Mathf.Abs(k.x * step - c.x) < hx - 0.2f && Mathf.Abs(k.z * step - c.z) < hz - 0.2f);   // on its top (any walkable height)
                if (!reached)
                {
                    // what is on it and beside it: the deck's height, and the walk's height one step outside each side
                    string near = "";
                    foreach (var d in new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back })
                    {
                        float reachOut = (Mathf.Abs(d.x) > 0 ? hx : hz) + 0.5f; var g = ground(c + d * reachOut + Vector3.up * 9.4f);
                        RaycastHit h; var w = fort.transform.TransformPoint(c + d * reachOut + Vector3.up * 12);
                        if (Physics.Raycast(w, -fort.transform.up, out h, 12, ~0, QueryTriggerInteraction.Ignore)) near += " " + (d.x > 0 ? "E" : d.x < 0 ? "W" : d.z > 0 ? "N" : "S") + fort.transform.InverseTransformPoint(h.point).y.ToString("F1") + h.collider.name.Split(' ')[0];
                    }
                    missing.Add((b.Kind >= 40 ? "gate " : "tower ") + b.X + "," + b.Z + " [deck " + pair.Value.y.ToString("F1") + near + "]");
                }
            }
            return missing;
        }
        // "fortwalls" round 5 (owner: gaps beside the walks, flickering decks, a merlon standing on a walk): each gallery deck end meets
        // a walk at its height or a wall face (an end with walk again within 2 m is a gap; one with nothing near is only counted),
        // no two decks overlap at one height, no curtain merlon has walk on both sides. walkmap-<id>.png: top view, 0.15 m a pixel,
        // green gallery, olive high wall top, blue-grey low wall top, blue towers, cyan stairs, red merlons, white crosses = issues.
        internal static List<string> WalkGaps(FortLevel fort, string map, out int deadEnds)
        {
            var issues = new List<string>(); var marks = new List<Vector3>(); var t = fort.transform; int dead = 0;
            System.Func<Vector3, float, RaycastHit?> down = (local, len) => { RaycastHit h; return Physics.Raycast(t.TransformPoint(local), -t.up, out h, len, ~0, QueryTriggerInteraction.Ignore) ? h : (RaycastHit?)null; };
            System.Func<Vector3, float, bool> walkAt = (local, y) => { var h = down(new Vector3(local.x, y + 0.6f, local.z), 1.0f); return h.HasValue && h.Value.normal.y > 0.6f && !h.Value.collider.name.EndsWith("merlon") && Mathf.Abs(t.InverseTransformPoint(h.Value.point).y - y) < 0.35f; };
            var decks = fort.GetComponentsInChildren<Collider>().Where(r => r.enabled && r.name == "Wall gallery deck").Select(r => r.transform).ToList();
            foreach (var r in decks)
            {
                Vector3 c = r.localPosition, s = r.localScale; float top = c.y + s.y / 2;
                // the run is along the wall: the wall stands at one side across it (a piece trimmed at a corner can be shorter than wide)
                System.Func<Vector3, float, bool> wallAt = (way, reach) => Physics.RaycastAll(t.TransformPoint(c + Vector3.down * 0.5f), t.TransformDirection(way), reach, ~0, QueryTriggerInteraction.Ignore).Any(h => h.collider.name.Contains("curtain wall"));
                bool wallAcrossX = wallAt(Vector3.right, s.x / 2 + 0.3f) || wallAt(Vector3.left, s.x / 2 + 0.3f), wallAcrossZ = wallAt(Vector3.forward, s.z / 2 + 0.3f) || wallAt(Vector3.back, s.z / 2 + 0.3f);
                bool alongX = wallAcrossZ != wallAcrossX ? wallAcrossZ : s.x >= s.z; Vector3 run = alongX ? Vector3.right : Vector3.forward, across = alongX ? Vector3.forward : Vector3.right;
                float len = (alongX ? s.x : s.z) / 2, wid = (alongX ? s.z : s.x) / 2;
                foreach (float sign in new[] { -1f, 1f })
                {
                    int open = 0; string blocker = null;
                    foreach (float u in new[] { -0.7f, 0f, 0.7f })
                    {
                        Vector3 edge = c + run * sign * len + across * u * wid; edge.y = top; RaycastHit face;
                        if (Physics.Raycast(t.TransformPoint(edge - run * sign * 0.1f + Vector3.up * 0.4f), t.TransformDirection(run * sign), out face, 0.5f, ~0, QueryTriggerInteraction.Ignore))
                        {
                            string fn = face.collider.name;   // masonry ends a walk; anything else standing there cuts it
                            if (face.collider is CharacterController || face.collider.GetComponentInParent<DaggerfallWorkshop.DaggerfallEnemy>() != null || fn.Contains("Ladder") || fn.Contains("adder")) continue;   // people and ladders come and go
                            if (!new[] { "curtain wall", "Tower", "drum", "Gatehouse", "gate", "corner stone", "Keep", "Hall", "parapet", "Join", "join" }.Any(k => fn.Contains(k))) blocker = fn;
                            continue;
                        }
                        if (!walkAt(edge + run * sign * 0.12f, top)) open++;
                    }
                    if (blocker != null) { Vector3 at = c + run * sign * len; issues.Add("walk cut by " + blocker + " at " + at.x.ToString("F1") + "," + at.z.ToString("F1")); marks.Add(at); continue; }
                    if (open < 2) continue;
                    Vector3 end = c + run * sign * len; end.y = top; bool more = false;
                    float dist = 0; for (float d = 0.3f; d <= 2.0f && !more; d += 0.15f) { more = walkAt(end + run * sign * d, top); dist = d; }
                    System.Func<Vector3, string> what = q => { var hh = down(new Vector3(q.x, top + 0.6f, q.z), 3.0f); return hh.HasValue ? hh.Value.collider.name + "@" + t.InverseTransformPoint(hh.Value.point).y.ToString("F2") : "nothing"; };
                    Vector3 gapMid = end + run * sign * dist / 2;
                    if (more) { issues.Add("gap at " + end.x.ToString("F1") + "," + end.z.ToString("F1") + " [" + r.name + " top " + top.ToString("F2") + " " + (alongX ? "x" : "z") + (sign > 0 ? "+" : "-") + ", next " + what(end + run * sign * 0.12f) + ", walk " + what(end + run * sign * dist) + " at " + dist.ToString("F2") + "]"); marks.Add(end); } else dead++;
                }
            }
            decks = fort.GetComponentsInChildren<Collider>().Where(r => r.enabled && r.name.StartsWith("Wall gallery") && !r.name.Contains("corbel")).Select(r => r.transform).ToList();   // overlaps: every deck piece
            for (int i = 0; i < decks.Count; i++)
                for (int j = 0; j < i; j++)
                {
                    Vector3 a = decks[i].localPosition, sa = decks[i].localScale / 2, b = decks[j].localPosition, sb = decks[j].localScale / 2;
                    float ix = Mathf.Min(a.x + sa.x, b.x + sb.x) - Mathf.Max(a.x - sa.x, b.x - sb.x), iz = Mathf.Min(a.z + sa.z, b.z + sb.z) - Mathf.Max(a.z - sa.z, b.z - sb.z);
                    if (ix > 0.02f && iz > 0.02f && Mathf.Abs(a.y + sa.y - b.y - sb.y) < 0.005f) { var p = (a + b) / 2; issues.Add("decks overlap at " + p.x.ToString("F1") + "," + p.z.ToString("F1") + " [" + decks[i].name + " / " + decks[j].name + "]"); marks.Add(p); }
                }
            foreach (var m in fort.GetComponentsInChildren<Collider>().Where(r => r.enabled && r.name == "Curtain merlon").Select(r => r.transform).ToList())
                if (fort.WalkBothSides(m)) { var p = m.localPosition; issues.Add("merlon on a walk at " + p.x.ToString("F1") + "," + p.z.ToString("F1")); marks.Add(p); }
            deadEnds = dead;
            if (map == null) return issues;
            const float px = 0.15f; float hx = fort.HalfX + 1.5f, hz = fort.HalfZ + 1.5f; int w = Mathf.CeilToInt(2 * hx / px), hgt = Mathf.CeilToInt(2 * hz / px);
            var img = new Texture2D(w, hgt, TextureFormat.RGB24, false); var pixels = new Color32[w * hgt]; var others = new HashSet<string>();
            for (int zi = 0; zi < hgt; zi++)
                for (int xi = 0; xi < w; xi++)
                {
                    var h = down(new Vector3(-hx + xi * px, 14, -hz + zi * px), 16); Color32 col = new Color32(40, 40, 40, 255);
                    if (h.HasValue)
                    {
                        float y = t.InverseTransformPoint(h.Value.point).y; string n = h.Value.collider.name;
                        if (n.EndsWith("merlon")) col = new Color32(200, 40, 40, 255);
                        else if (n.Contains("stair") || n.Contains("Stair")) col = new Color32(70, 200, 200, 255);
                        else if (y < 2.5f) { byte g = (byte)Mathf.Clamp(40 + y * 10, 0, 255); col = new Color32(g, g, g, 255); }
                        else if (n == "Wall gallery deck") col = new Color32(80, 210, 80, 255);
                        else if (n.Contains("gallery")) col = new Color32(200, 140, 60, 255);
                        else if (n == "AIV curtain wall") col = y < 4.5f ? new Color32(120, 120, 180, 255) : new Color32(170, 170, 100, 255);
                        else if (n.Contains("ower") || n.Contains("rum") || n.Contains("ate")) col = new Color32(90, 120, 230, 255);
                        else { col = new Color32(150, 90, 150, 255); others.Add(n + "@" + y.ToString("F1")); }
                    }
                    pixels[zi * w + xi] = col;
                }
            foreach (var m in marks)
            {
                int cx = Mathf.RoundToInt((m.x + hx) / px), cz = Mathf.RoundToInt((m.z + hz) / px);
                for (int k = -6; k <= 6; k++)
                    foreach (var q in new[] { new Vector2Int(cx + k, cz + k), new Vector2Int(cx + k, cz - k) })
                        if (q.x >= 0 && q.y >= 0 && q.x < w && q.y < hgt) pixels[q.y * w + q.x] = new Color32(255, 255, 255, 255);
            }
            Debug.Log("[Forts] walkmap " + map + " other tops: " + string.Join(", ", others.Select(o => o.Split('@')[0]).Distinct().ToArray()));
            img.SetPixels32(pixels); img.Apply();
            string dir = System.IO.Path.Combine(DaggerfallWorkshop.DaggerfallUnity.Settings.PersistentDataPath, "FortsSelfTest"); System.IO.Directory.CreateDirectory(dir);
            System.IO.File.WriteAllBytes(System.IO.Path.Combine(dir, map + ".png"), img.EncodeToPNG()); Object.Destroy(img);
            return issues;
        }
        static IEnumerator ExerciseWalls(FortMod host)
        {
            int gapForts = 0, maps = 0, allDead = 0;
            int apronMoved = 0, apronLeft = 0, hostile = 0, towns = 0, wallLadders = 0; var noLadder = new List<string>();
            int forts = 0, bad = 0;
            foreach (int id in FortMod.SiteIds.OrderBy(i => i).ToArray())
            {
                if (!Only(id)) continue;
                var sc = ScenarioOf(host, id);
                if (WallShots && sc == "Daedric" && !fixShots.ContainsKey("daedric-h") && host.Travel(id).StartsWith("Travelling to"))
                { yield return Wait(host); var df = host.GetLevel(id); if (df != null && df.Plan.Sealed) yield return TakeDaedricDoorShot(df, id); continue; }
                if (sc == "Daedric" || sc == "OrcHold" || sc == "Timber") continue;
                if (!host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id); if (fort == null || !string.IsNullOrEmpty(fort.Plan.Special)) continue;
                Physics.SyncTransforms(); forts++;
                var missing = UnreachedTops(fort);
                if (missing.Count > 0) bad++;
                int dead; var gaps = WalkGaps(fort, null, out dead); allDead += dead;
                if ((gaps.Count > 0 || !string.IsNullOrEmpty(OnlySites)) && maps++ < 40) { int ignored; WalkGaps(fort, "walkmap-" + id, out ignored); }
                if (gaps.Count > 0) gapForts++;
                // 1.0.5 (owner 2026-11-22): nothing big left in front of the keep door; two yard-to-walk ladders in hostile forts.
                var plan = fort.Plan; var crowd = new List<string>();
                if (plan.Smithies != null) crowd.AddRange(plan.Smithies.Where(v => fort.InKeepApron(v, 0)).Select(v => "smithy"));
                if (plan.Camps != null) crowd.AddRange(plan.Camps.Where(v => fort.InKeepApron(v, 0)).Select(v => "camp"));
                if (plan.MarketStalls != null) crowd.AddRange(plan.MarketStalls.Where(v => fort.InKeepApron(v, 0)).Select(v => "stall"));
                if (plan.Feature != null && FortLevel.MovableFeatures.Contains(plan.Feature.Style) && fort.InKeepApron(plan.Feature.Position, 0)) crowd.Add(plan.Feature.Style);
                Check(crowd.Count <= fort.ApronGroupsLeft, FortMod.SiteName(id) + ": keep front clear (" + fort.ApronGroupsMoved + " groups moved" + (crowd.Count > 0 ? "; still there: " + string.Join(", ", crowd.ToArray()) : "") + ")");
                apronMoved += fort.ApronGroupsMoved; apronLeft += crowd.Count;
                if (!fort.Undead) { if (plan.Town) towns++; else hostile++; wallLadders += fort.WallLadders; if (fort.WallLadders == 0) noLadder.Add(FortMod.SiteName(id)); }
                // Owner 2026-11-22: no gallery deck over any ladder's climb (CutGalleriesAtLadders).
                var roofed = fort.GetComponentsInChildren<DungeonSystems.DungeonLadder>().Where(l => new[] { -0.3f, 0f, 0.3f }.Any(a => Physics.RaycastAll(l.transform.TransformPoint(new Vector3(a, 0.5f, 0.4f)), l.transform.up, l.Height - 0.8f, ~0, QueryTriggerInteraction.Ignore).Any(h => h.collider.name.StartsWith("Wall gallery")))).Select(l => fort.transform.InverseTransformPoint(l.transform.position).ToString("F1")).ToList();
                Check(roofed.Count == 0, FortMod.SiteName(id) + ": no wall gallery over a ladder (" + (roofed.Count == 0 ? "none, " + fort.GalleryLadderCuts + " pieces cut" : string.Join(", ", roofed.ToArray())) + ")");
                if (WallShots) { yield return TakeWallShots(fort, id); if (ShotsDone) break; }
                // FORTS_LADDER_SHOTS=1 (owner 2026-11-22: falls and floating merlons at wall ladders): each wall ladder from the walk both ways, the yard and above.
                if (System.Environment.GetEnvironmentVariable("FORTS_LADDER_SHOTS") == "1")
                {
                    int n = 0;
                    foreach (var l in fort.GetComponentsInChildren<DungeonSystems.DungeonLadder>().Where(l => l.Height < 7.3f).ToList())
                    {
                        Transform lt = l.transform; Vector3 head = lt.position + lt.up * (l.Height - 1.15f); n++;
                        foreach (float side in new[] { -1f, 1f })
                        { Vector3 eye = head + lt.right * side * 4 - lt.forward * 0.5f + lt.up * 1.7f; yield return Look(eye, YawTo(eye, head), 20, "ladder-" + id + "-" + n + (side < 0 ? "-walkL" : "-walkR")); }
                        Vector3 yard = lt.position + lt.forward * 6 + lt.up * 1.7f; yield return Look(yard, YawTo(yard, head), -35, "ladder-" + id + "-" + n + "-yard");
                        Vector3 air = head + lt.forward * 4 + lt.up * 7; yield return Look(air, YawTo(air, head), 55, "ladder-" + id + "-" + n + "-air");
                    }
                }
                Check(gaps.Count == 0, FortMod.SiteName(id) + ": wall walks without gaps, overlaps or merlons in the way (" + (gaps.Count == 0 ? "none" : string.Join("; ", gaps.Take(12).ToArray()) + (gaps.Count > 12 ? " +" + (gaps.Count - 12) : "")) + "; dead ends " + dead + ")");
                Check(missing.Count == 0, FortMod.SiteName(id) + ": every tower and gatehouse top joined by wall walks (" + (missing.Count == 0 ? "all" : "cut off: " + string.Join(", ", missing.ToArray())) + "; galleries " + fort.GalleryCells + ", fills " + fort.GalleryFills + ", merlons opened " + fort.MerlonsOpened + ")");
                if (missing.Count > 0 && bad <= 6)
                {
                    var b = fort.Plan.Buildings.First(x => missing[0].StartsWith((x.Kind >= 40 ? "gate " : "tower ") + x.X + "," + x.Z + " ") && (x.Kind >= 30 && x.Kind <= 43));
                    // From the wall walk: the nearest wall cell to the cut-off top, 4 m back along the wall, looking at the join.
                    Vector3 lc = new Vector3((b.X + b.Width / 2f) * fort.Plan.Cell - fort.HalfX, 0, (b.Z + b.Depth / 2f) * fort.Plan.Cell - fort.HalfZ);
                    int best = -1; float bestD = float.MaxValue;
                    for (int i = 0; i < fort.Plan.Cells.Length; i++)
                    {
                        int k = fort.Plan.Cells[i]; if (k < 10 || k > 13) continue;
                        var wc = new Vector3((i % fort.Plan.Width + 0.5f) * fort.Plan.Cell - fort.HalfX, 0, (i / fort.Plan.Width + 0.5f) * fort.Plan.Cell - fort.HalfZ);
                        float dd = Vector3.Distance(wc, lc); if (dd > 4f && dd < bestD) { bestD = dd; best = i; }
                    }
                    Vector3 eyeL = best < 0 ? lc + Vector3.up * 13 : new Vector3((best % fort.Plan.Width + 0.5f) * fort.Plan.Cell - fort.HalfX, 7.8f, (best / fort.Plan.Width + 0.5f) * fort.Plan.Cell - fort.HalfZ);
                    Vector3 eye = fort.transform.TransformPoint(eyeL), c = fort.transform.TransformPoint(lc + Vector3.up * 6.2f);
                    yield return Look(eye, YawTo(eye, c), 12, "walls-" + id);
                }
            }
            Check(forts > 0, "walls: " + forts + " forts walked, " + bad + " with a top cut off, " + gapForts + " with walk gaps, " + allDead + " gallery dead ends");
            Check(noLadder.Count <= (hostile + towns) / 10, "walls: " + wallLadders + " wall ladders in " + hostile + " hostile and " + towns + " town forts; none in " + noLadder.Count + (noLadder.Count > 0 ? " (" + string.Join(", ", noLadder.Take(20).ToArray()) + ")" : ""));
            Check(apronLeft <= 4, "walls: keep fronts: " + apronMoved + " groups moved, " + apronLeft + " left for want of room");
        }

        // "fortladders" (1.0.5, owner): a hostile orc at the foot of a Rookwatch tower ladder, the player on the tower above: the orc
        // climbs (no attack on the way) and stands on the deck; hurt halfway up, a second one lets go and falls.
        static IEnumerator ExerciseLadders(FortMod host)
        {
            var gm = GameManager.Instance;
            if (!host.Travel(FortMod.LocationId).StartsWith("Travelling to")) yield break;
            yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
            var fort = host.GetLevel(FortMod.LocationId);
            var ladder = fort == null ? null : fort.Ladders.FirstOrDefault(l => l != null && !l.Broken && l.Height > 5);
            Check(ladder != null, "ladders: Rookwatch has a tower ladder");
            if (ladder == null) yield break;
            var orc = fort.GetComponentsInChildren<DaggerfallWorkshop.DaggerfallEnemy>().Select(e => e.GetComponent<DaggerfallWorkshop.Game.Entity.DaggerfallEntityBehaviour>())
                .FirstOrDefault(e => e != null && e.Entity is DaggerfallWorkshop.Game.Entity.EnemyEntity && ((DaggerfallWorkshop.Game.Entity.EnemyEntity)e.Entity).MobileEnemy.ID == (int)DaggerfallWorkshop.MobileTypes.Orc);
            Check(orc != null, "ladders: an orc to climb");
            if (orc == null) yield break;
            Vector3 top = ladder.transform.TransformPoint(new Vector3(0, ladder.Height + 0.1f, -ladder.ExitDistance - 0.6f));
            FortMod.Warp(top, 0); gm.PlayerEntity.GodMode = true;
            var cc = orc.GetComponent<CharacterController>(); cc.enabled = false; orc.transform.position = ladder.transform.TransformPoint(new Vector3(0, 0.05f, 0.9f)) + Vector3.up * (orc.transform.position.y - cc.bounds.min.y); cc.enabled = true;
            var motor = orc.GetComponent<EnemyMotor>(); motor.IsHostile = true;
            orc.GetComponent<EnemySenses>().LastKnownTargetPos = gm.PlayerObject.transform.position;   // chasing: it saw the player go up
            var climbers = ladder.GetComponent<DungeonSystems.DungeonLadderClimbers>();
            bool started = false; float until = Time.realtimeSinceStartup + 20;
            float y = -1; string why = "";
            while (Time.realtimeSinceStartup < until)
            {
                if (orc == null || ladder == null) { why = orc == null ? " - the orc was removed" : " - the ladder was removed"; break; }
                if (climbers != null && climbers.Climber == orc) started = true;
                y = ladder.transform.InverseTransformPoint(orc.transform.position).y;
                if (started && climbers.Climber == null) break;
                var occ = orc.GetComponent<CharacterController>(); var feetL = ladder.transform.InverseTransformPoint(new Vector3(occ.bounds.center.x, occ.bounds.min.y, occ.bounds.center.z));
                var pc = gm.PlayerController; var pl = ladder.transform.InverseTransformPoint(new Vector3(pc.bounds.center.x, pc.bounds.min.y, pc.bounds.center.z));
                why = " [climbers " + (climbers != null) + " orc " + feetL.ToString("F1") + " hostile " + orc.GetComponent<EnemyMotor>().IsHostile + " motor " + orc.GetComponent<EnemyMotor>().enabled + " player " + pl.ToString("F1") + " active " + DaggerfallWorkshop.ActiveGameObjectDatabase.GetActiveEnemyBehaviours().Contains(orc) + "]";
                FortMod.Warp(top, 0); yield return new WaitForSecondsRealtime(0.2f);
            }
            Check(started && ladder != null && y > ladder.Height - 1.5f, "ladders: the orc climbs the ladder to the player (started " + started + ", height " + y.ToString("F1") + (ladder != null ? " of " + ladder.Height.ToString("F1") : "") + why + ")");
            gm.PlayerEntity.GodMode = false;
        }
    }
}
