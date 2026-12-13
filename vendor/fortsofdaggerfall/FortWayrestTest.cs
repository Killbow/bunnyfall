using System.Collections;
using System.Linq;
using System.Reflection;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseWayrest(FortMod host)
        {
            yield return Visit(host, "sablemere");
            var sablemere = host.GetLevel(62020);
            Check(sablemere != null && sablemere.OssuaryMourners != null, "Sablemere: the ossuary and turning mourners stream");
            if (sablemere == null || sablemere.OssuaryMourners == null) yield break;
            var puzzle = sablemere.OssuaryMourners;
            Check(!puzzle.IsSolved && sablemere.OssuarySlab.Motion.State.Value == 0, "Sablemere: the tomb starts sealed");
            Vector3 tomb = sablemere.Plan.Feature.Position;
            yield return Look(sablemere.Point(tomb.x + 0.4f, 0.25f, tomb.z + 8.2f), 180, 0, "sablemere-mourners");
            puzzle.Dials[0].TryActivate();
            Check(!puzzle.IsSolved && sablemere.OssuarySlab.Motion.State.Value == 0, "Sablemere: an incorrect facing leaves the slab shut");
            foreach (int dial in Enumerable.Range(0, puzzle.Dials.Count))
                for (int step = 0; step < 3 && puzzle.State.Positions[dial] != 2; step++) puzzle.Dials[dial].TryActivate();
            yield return new WaitForSecondsRealtime(3);
            Check(puzzle.IsSolved && sablemere.OssuarySlab.Motion.State.Value > 2.4f, "Sablemere: facing the tomb sinks the slab");
            Check(sablemere.GetComponentsInChildren<DaggerfallLoot>().Any(l => Vector3.Distance(l.transform.position,
                sablemere.Point(tomb.x, 0.04f, tomb.z - 1.15f)) < 0.8f), "Sablemere: the opened ossuary contains a native treasure chest");
            yield return Look(sablemere.Point(tomb.x + 0.86f, 0.22f, tomb.z + 3.05f), 180, 0, "sablemere-open-ossuary");
            yield return Walk(sablemere.Point(tomb.x, 0.04f, tomb.z + 2.73f));
            yield return Walk(sablemere.Point(tomb.x, 0.04f, tomb.z - 0.3f));

            yield return Visit(host, "divia");
            var divia = host.GetLevel(62048);
            DFLocation location;
            Check(divia != null && host.Find(out location, 62048) && location.HasDungeon && !divia.Plan.Town,
                "Divia: a Wayrest bandit fort streams with a native cellar");
            if (divia == null || divia.DiviaRoute == null) yield break;
            var route = divia.DiviaRoute;
            var player = GameManager.Instance.PlayerObject.transform;
            Check(Vector3.Distance(player.position, divia.transform.TransformPoint(route[0])) < 3,
                "Divia: travel puts the player at the lower barbican");
            int supported = 0, samples = 0;
            for (int leg = 1; leg < route.Length; leg++)
                for (int sample = 0; sample <= 8; sample++)
                {
                    Vector3 expected = divia.transform.TransformPoint(Vector3.Lerp(route[leg - 1], route[leg], sample / 8f));
                    RaycastHit hit;
                    samples++;
                    if (Physics.Raycast(expected + Vector3.up * 0.65f, Vector3.down, out hit, 1.2f, ~0, QueryTriggerInteraction.Ignore)) supported++;
                }
            Check(supported == samples, "Divia: both stair flights and every landing are supported (" + supported + "/" + samples + ")");
            var pieces = divia.GetComponentsInChildren<MeshRenderer>();
            foreach (var pair in new[] { new[] { "middle", "lower" }, new[] { "summit", "upper" } })
            {
                var landing = pieces.Single(r => r.name == "Divia " + pair[0] + " landing approach");
                float top = pieces.Where(r => r.name.StartsWith("Divia " + pair[1] + " ascent tread ")).Max(r => r.bounds.max.y);
                Check(landing.bounds.max.y - top > 0.03f, "Divia: " + pair[0] + " landing clears the final stair tread");
            }
            var lowerSpawns = divia.Plan.Enemies.Select(e => e.Position).Concat(divia.Plan.Chests.Select(c => c.Position)).Where(p => p.y < 0).ToArray();
            Check(lowerSpawns.Length == 3 && lowerSpawns.All(p => Physics.Raycast(divia.transform.TransformPoint(p) + Vector3.up * 0.25f,
                Vector3.down, 0.65f, ~LayerMask.GetMask("Player", "Enemies"), QueryTriggerInteraction.Ignore)),
                "Divia: lower and middle terrace guards and loot stand on masonry");
            for (int waypoint = 1; waypoint < route.Length; waypoint++)
                yield return Walk(divia.transform.TransformPoint(route[waypoint]));
            var vista = divia.transform.TransformPoint(new Vector3(-37, 1.4f, route[0].z + 5));
            yield return Look(vista, YawTo(vista, divia.transform.position), 8, "divia-terraces");
            yield return Look(divia.transform.TransformPoint(route[4] + Vector3.up * 0.15f), 0, 0, "divia-summit-gate");
            var courts = pieces.Where(r => r.name == "Lower enceinte court" || r.name == "Middle enceinte court" || r.name == "Summit court").ToArray();
            var terrain = GameManager.Instance.StreamingWorld.GetTerrainFromPixel(divia.MapPixel.x, divia.MapPixel.y).GetComponent<DaggerfallTerrain>();
            var summerGround = courts.Select(r => r.sharedMaterial.mainTexture.GetInstanceID()).ToArray();
            var now = DaggerfallUnity.Instance.WorldTime.Now;
            now.Year++;
            now.Month = 0;
            now.Day = 10;
            yield return null;
            yield return null;
            Check(courts.Length == 3 && courts.Select((r, i) => r.sharedMaterial.mainTexture.GetInstanceID() != summerGround[i]).All(changed => changed),
                "Divia: all three natural terraces switch texture in winter");
            terrain.PromoteTerrainData();
            yield return Look(vista, YawTo(vista, divia.transform.position), 8, "divia-winter-terraces");

            yield return Visit(host, "rosencourt");
            var town = host.GetLevel(62049);
            Check(town != null && town.Plan.Town && town.Plan.Source.IndexOf(".aiv", System.StringComparison.OrdinalIgnoreCase) >= 0 &&
                host.Find(out location, 62049) && location.Exterior.BuildingCount > 0 && !location.HasDungeon,
                "Rosencourt: the Wayrest AIV town streams with native service buildings");
            if (town == null) yield break;
            var guards = town.Soldiers.Where(s => s != null)
                .OrderBy(s => town.transform.InverseTransformPoint(s.Home).z).ToArray();
            Check(guards.Length == 4 && guards.All(s => s.Kind == FortSoldierRegistry.WayrestId && !s.Hostile &&
                Physics.Raycast(s.Home + Vector3.up * 0.4f, Vector3.down, 0.85f,
                    ~LayerMask.GetMask("Enemies", "Player"), QueryTriggerInteraction.Ignore)),
                "Rosencourt: four peaceful Wayrest soldiers have ground support at the gate and keep");
            var guardIds = guards.Select(s => s.GetComponent<DaggerfallEnemy>().LoadID).OrderBy(id => id).ToArray();
            var gateGuards = guards.Take(2).ToArray();
            var keepGuards = guards.Skip(2).ToArray();
            Check(gateGuards.Length == 2 && gateGuards.All(s => !s.Posted) &&
                keepGuards.Length == 2 && keepGuards.All(s => s.Posted), "Rosencourt: only the keep pair is posted");
            float wanderDeadline = Time.realtimeSinceStartup + 12;
            var moved = new bool[gateGuards.Length];
            var gm = GameManager.Instance;
            bool oldAI = gm.DisableAI;
            gm.DisableAI = false;
            try
            {
                while (Time.realtimeSinceStartup < wanderDeadline && !moved.All(value => value))
                {
                    for (int i = 0; i < gateGuards.Length; i++)
                        moved[i] |= Vector3.ProjectOnPlane(gateGuards[i].transform.position - gateGuards[i].Home, Vector3.up).magnitude > 0.6f;
                    yield return null;
                }
            }
            finally { gm.DisableAI = oldAI; }
            Check(moved.Length == 2 && moved.All(value => value) &&
                keepGuards.All(s => Vector3.ProjectOnPlane(s.transform.position - s.Home, Vector3.up).magnitude < 0.25f),
                "Rosencourt: both gate soldiers wander and both keep guards hold position");
            int towerCount = town.Plan.Buildings.Count(b => b.Kind >= 30 && b.Kind <= 34) + 5;
            Check(town.WayrestFlags.Count == towerCount, "Rosencourt: every keep and curtain tower flies Wayrest's crest");
            var props = town.GetComponentsInChildren<Renderer>();
            Bounds table = props.Single(r => r.name == "Keep mess table").bounds;
            var candle = props.Single(r => r.name == "Keep mess candle");
            var food = props.Where(r => r.name == "Bread on the mess table" || r.name == "Supper on the mess table").ToArray();
            Vector3 candleCentre = candle.bounds.center;
            Check(Mathf.Abs(candle.bounds.min.y - table.max.y) < 0.01f &&
                Mathf.Abs(candleCentre.x - table.center.x) < 0.05f && Mathf.Abs(candleCentre.z - table.center.z) < 0.05f,
                "Rosencourt: the candelabra base sits in the centre of the tabletop");
            Check(food.Length == 2 && food.All(r =>
                Vector3.ProjectOnPlane(r.bounds.center - candleCentre, Vector3.up).magnitude >
                (r.GetComponent<Billboard>().Summary.Size.x + candle.GetComponent<Billboard>().Summary.Size.x) / 2),
                "Rosencourt: the candelabra clears both bread and meat");

            bool wasHD = DungeonArt.HD, wasAnimated = DungeonArt.AnimateBanners;
            var setResolution = typeof(DungeonArt).GetMethod("SetResolution", BindingFlags.Static | BindingFlags.NonPublic);
            var animation = typeof(DungeonArt).GetProperty(nameof(DungeonArt.AnimateBanners));
            try
            {
                foreach (bool vanilla in new[] { true, false })
                {
                    setResolution.Invoke(null, new object[] { !vanilla });
                    Check(town.WayrestFlags.Count > 0 && town.WayrestFlags.All(flag =>
                    {
                        var texture = flag.GetComponent<Renderer>().sharedMaterial.mainTexture;
                        return texture != null && texture.width == (vanilla ? 64 : 512) &&
                            texture.filterMode == (vanilla ? FilterMode.Point : FilterMode.Bilinear);
                    }), "Rosencourt: every flag switches to " + (vanilla ? "vanilla resolution" : "HD"));
                }
                var flagMesh = town.WayrestFlags[0].GetComponent<MeshFilter>().sharedMesh;
                animation.SetValue(null, true, null);
                yield return new WaitForSecondsRealtime(0.2f);
                var before = flagMesh.vertices;
                yield return new WaitForSecondsRealtime(0.2f);
                var after = flagMesh.vertices;
                Check(before[0] == after[0] && before[1] == after[1] && !before.SequenceEqual(after),
                    "Rosencourt: flag ripples while its pole edge stays fixed");
                animation.SetValue(null, false, null);
                yield return new WaitForSecondsRealtime(0.2f);
                before = flagMesh.vertices;
                yield return new WaitForSecondsRealtime(0.2f);
                Check(before.SequenceEqual(flagMesh.vertices), "Rosencourt: disabling banner animation holds the flags still");
                animation.SetValue(null, true, null);
                var view = table.center + Vector3.forward * 2.8f;
                view.y = table.max.y - 0.77f;
                yield return Look(view, YawTo(view, table.center), 12, "rosencourt-mess-table");
                var keep = town.Plan.Buildings.Single(b => b.Kind == 38);
                var centre = new Vector3((keep.X + keep.Width / 2f - town.Plan.Width / 2f) * town.Plan.Cell, 0,
                    (keep.Z + keep.Depth / 2f - town.Plan.Depth / 2f) * town.Plan.Cell);
                Vector3 at = centre + new Vector3(-16, 5.5f, -24);
                yield return Look(town.transform.TransformPoint(at), YawTo(at, centre), -18, "rosencourt-wayrest-keep");
            }
            finally
            {
                setResolution.Invoke(null, new object[] { wasHD });
                animation.SetValue(null, wasAnimated, null);
            }

            yield return Visit(host, "sablemere");
            sablemere = host.GetLevel(62020);
            Check(sablemere != null && sablemere.OssuaryMourners.IsSolved && sablemere.OssuarySlab.Motion.State.Value > 2.4f,
                "Sablemere: the solved tomb stays open after leaving and returning");
            yield return Visit(host, "rosencourt");
            town = host.GetLevel(62049);
            Check(town != null && town.Soldiers.Count(s => s != null && s.Posted) == 2 &&
                town.Soldiers.Where(s => s != null)
                .Select(s => s.GetComponent<DaggerfallEnemy>().LoadID).OrderBy(id => id).SequenceEqual(guardIds),
                "Rosencourt: revisiting restores the same four Wayrest soldiers with two posted");
        }
    }
}
