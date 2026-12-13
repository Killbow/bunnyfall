using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;

namespace FortsOfDaggerfall
{
    // "fortwalls" with FORTS_WALL_SHOTS=1 (owner round 5: show the fixes from his own angles): per fort an aerial view, the walk at an
    // inside corner, a walk end at a tower from the walk and from the yard, a cross wall from above; a sealed Daedric door close up.
    // Shots: FortsSelfTest/fix5-<id>-<what>.png. Stops once each kind has one High Rock and one Hammerfell shot.
    public static partial class FortSelfTest
    {
        static bool WallShots { get { return System.Environment.GetEnvironmentVariable("FORTS_WALL_SHOTS") == "1"; } }
        static readonly Dictionary<string, int> fixShots = new Dictionary<string, int>();
        static bool WantShot(string what, bool desert) { string k = what + (desert ? "-d" : "-h"); if (fixShots.ContainsKey(k)) return false; fixShots[k] = 1; return true; }
        static bool ShotsDone { get { return new[] { "corner", "tower", "yard", "cross", "aerial" }.All(w => fixShots.ContainsKey(w + "-h") && fixShots.ContainsKey(w + "-d")) && fixShots.ContainsKey("daedric-h"); } }

        static IEnumerator TakeWallShots(FortLevel fort, int id)
        {
            var t = fort.transform; bool desert = !string.IsNullOrEmpty(fort.Plan.DesertPalette); string tag = "fix5-" + id + "-";
            GameManager.Instance.PlayerEntity.GodMode = true;
            System.Func<Vector3, Vector3> W = l => t.TransformPoint(l);
            var decks = fort.GetComponentsInChildren<Collider>().Where(r => r.enabled && r.name == "Wall gallery deck").Select(r => r.transform).ToList();
            System.Func<Transform, Vector3, bool> wallSide = (d, dir) => Physics.Raycast(W(d.localPosition + Vector3.down * 0.6f), t.TransformDirection(dir), Mathf.Min(d.localScale.x, d.localScale.z) / 2 + 0.4f, ~0, QueryTriggerInteraction.Ignore);
            bool cross = HasCrossWall(fort);
            if ((cross || desert) && WantShot("aerial", desert))
            {
                Vector3 eye = W(new Vector3(0, 30, -fort.HalfZ * 0.9f)), at = W(Vector3.zero);
                yield return Look(eye, YawTo(eye, at), 50, tag + "aerial");
            }
            foreach (var d in decks)
            {
                Vector3 c = d.localPosition, s = d.localScale; bool alongX = s.x >= s.z; Vector3 run = alongX ? Vector3.right : Vector3.forward, across = alongX ? Vector3.forward : Vector3.right;
                float len = (alongX ? s.x : s.z) / 2; if (len < 2.5f) continue;
                Vector3 inward = wallSide(d, across) ? -across : across;
                foreach (float sign in new[] { -1f, 1f })
                {
                    Vector3 end = c + run * sign * len, past = end + run * sign * 0.3f;
                    // An inside corner: the deck end runs into the side of a deck across it.
                    var other = decks.FirstOrDefault(e => e != d && Mathf.Abs(past.x - e.localPosition.x) < e.localScale.x / 2 && Mathf.Abs(past.z - e.localPosition.z) < e.localScale.z / 2 && (e.localScale.x >= e.localScale.z) != alongX);
                    if (other != null && WantShot("corner", desert))
                    {
                        Vector3 eye = W(end - run * sign * 3.2f + inward * 0.2f + Vector3.up * 1.7f);
                        yield return Look(eye, YawTo(eye, W(end)), 35, tag + "corner");
                    }
                    // A walk end at a tower: tower masonry just past the end.
                    RaycastHit hit;
                    if (other == null && Physics.Raycast(W(end - run * sign * 0.1f + Vector3.up * 0.4f), t.TransformDirection(run * sign), out hit, 0.5f, ~0, QueryTriggerInteraction.Ignore) &&
                        (hit.collider.name.Contains("Tower") || hit.collider.name.Contains("corner stone")))
                    {
                        if (WantShot("tower", desert))
                        {
                            Vector3 eye = W(end - run * sign * 3.5f + inward * 0.3f + Vector3.up * 1.7f);
                            yield return Look(eye, YawTo(eye, W(end)), 30, tag + "tower");
                        }
                        if (WantShot("yard", desert))
                        {
                            Vector3 foot = end - run * sign * 1.5f + inward * 6f; foot.y = 0;
                            Vector3 eye = W(foot + Vector3.up * 1.7f);
                            yield return Look(eye, YawTo(eye, W(end)), -32, tag + "yard");
                        }
                    }
                }
            }
            if (cross && WantShot("cross", desert))
            {
                Vector2Int c, n; CrossWall(fort, out c, out n);
                Vector3 cell = new Vector3((c.x + 0.5f) * fort.Plan.Cell - fort.HalfX, 6, (c.y + 0.5f) * fort.Plan.Cell - fort.HalfZ);
                var keep = fort.Plan.Buildings.FirstOrDefault(x => x.Kind == 38);
                Vector3 keepAt = keep == null ? Vector3.zero : new Vector3((keep.X + keep.Width / 2f) * fort.Plan.Cell - fort.HalfX, 6, (keep.Z + keep.Depth / 2f) * fort.Plan.Cell - fort.HalfZ);
                Vector3 axis = new Vector3(n.x, 0, n.y), away = Vector3.Project(cell - keepAt, axis); away = away.sqrMagnitude < 0.01f ? axis : away.normalized;
                Vector3 eye = W(cell + away * 9 + Vector3.up * 14);
                yield return Look(eye, YawTo(eye, W(cell)), 50, tag + "cross");
            }
            GameManager.Instance.PlayerEntity.GodMode = false;
        }
        static bool HasCrossWall(FortLevel fort) { Vector2Int c, n; return CrossWall(fort, out c, out n); }
        // A high wall cell with yard on two opposite sides.
        static bool CrossWall(FortLevel fort, out Vector2Int cell, out Vector2Int side)
        {
            int Wd = fort.Plan.Width, Dp = fort.Plan.Depth; cell = side = Vector2Int.zero;
            for (int i = 0; i < fort.Plan.Cells.Length; i++)
            {
                int k = fort.Plan.Cells[i]; if (k != 10 && k != 12) continue; var c = new Vector2Int(i % Wd, i / Wd);
                foreach (var n in new[] { Vector2Int.right, Vector2Int.up })
                {
                    var a = c + n; var b = c - n;
                    if (a.x < 0 || b.x < 0 || a.y < 0 || b.y < 0 || a.x >= Wd || b.x >= Wd || a.y >= Dp || b.y >= Dp) continue;
                    if (fort.Plan.Cells[a.y * Wd + a.x] != 0 || fort.Plan.Cells[b.y * Wd + b.x] != 0 || !fort.InsideCourt(a) || !fort.InsideCourt(b)) continue;
                    cell = c; side = n; return true;
                }
            }
            return false;
        }

        static IEnumerator TakeDaedricDoorShot(FortLevel fort, int id)
        {
            var root = fort.EntranceStructure; if (root == null || fort.CellarBoardsGeometry == null || !WantShot("daedric", false)) yield break;
            Check(fort.CellarBoardsGeometry.GetComponentInParent<DaggerfallStaticDoors>() == null, FortMod.SiteName(id) + ": the Daedric door's boards take a click themselves, not the door behind them");
            Vector3 eye = root.transform.TransformPoint(new Vector3(0, 1.6f, -3.2f)), at = root.transform.TransformPoint(new Vector3(0, 1.0f, 0));
            yield return Look(eye, YawTo(eye, at), 10, "fix5-" + id + "-daedric-door");
        }
    }
}
