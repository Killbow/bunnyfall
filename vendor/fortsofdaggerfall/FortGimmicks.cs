using System.Collections;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // Fort gimmicks (owner, 0.16.0) in the plain dungeon keeps, chosen per fort from its location ID:
    //  - Secret cache (two forts in three): a false wall in front of the keep's east wall; a loose stone in it sinks a door-sized
    //    section into the floor and reveals an alcove with a chest; stepping into it counts as a found secret.
    //  - Dart trap (one fort in two): a worn flagstone between the keep door and the stair fires three darts (3 damage each) from
    //    a slot in the east wall, once.
    //  - War banner: orc and bandit keeps fly their banner from a pole on the keep roof.
    // Every piece is placed only where an overlap test finds room (no stair, furniture, hatch or roof fitting in the way).
    public partial class FortLevel
    {
        public DungeonMover CacheSlab { get; private set; }
        public DungeonTrigger CacheStone { get; private set; }
        public DungeonTrigger CacheSecret { get; private set; }
        public DungeonTrigger DartPlate { get; private set; }
        public DungeonTurret DartTurret { get; private set; }
        public GameObject WarBanner { get; private set; }
        public int DartsFired { get; private set; }
        public GameObject DartFlagstone { get; private set; }
        public GameObject AlcoveFloor { get; private set; }
        
        internal bool HasGimmickKeep
        {
            get { return !Plan.Town && string.IsNullOrEmpty(Plan.Special) && Plan.Scenario != "Daedric" && Plan.Scenario != "OrcHold" && !IsConjurerKeep && Plan.KeepStyle != "RoundDonjon" && Plan.Buildings.Any(k => k.Kind == 38); }
        }
        uint GimmickHash { get { return unchecked((uint)LocationId * 2654435761u); } }

        // Mod options (Forts of Daggerfall / Gimmicks, 0.18.0): off means the trap is never built in forts created afterwards.
        internal static bool KegsEnabled = true, LogsEnabled = true, DartsEnabled = true;

        void BuildGimmicks()
        {
            var keep = Plan.Buildings.First(k => k.Kind == 38);
            float w = keep.Width * S, d = keep.Depth * S; Vector3 p = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            Physics.SyncTransforms();
            BuildRampart();   // 0.19.0: planned before the curtain was built (FortAmbush.cs)
            if (Plan.Special == "Karen") KarenMaze();   // 0.19.0 (FortMaze.cs)
            if (!HasGimmickKeep) { if (DungeonFort) BuildFeatures(p, w, d, false); return; }
            uint h = GimmickHash;
            var rng = new System.Random(unchecked((int)(h & 0x7fffffff)));
            bool orcs = dungeonType == DaggerfallConnect.DFRegion.DungeonTypes.OrcStronghold;
            bool raiders = orcs || dungeonType == DaggerfallConnect.DFRegion.DungeonTypes.HumanStronghold;
            if (h % 3 != 0) SecretCache(p, w, d);
            // 0.18.0 (owner): no fort has every trap. Raider keeps draw none, one or two of dart / logs / kegs at random,
            // other keeps a dart trap at one fort in two; each trap then picks its own spot (and the dart trap its storey).
            var traps = new System.Collections.Generic.List<string>();
            if (DartsEnabled) traps.Add("dart");
            if (raiders && LogsEnabled) traps.Add("logs");
            if (raiders && KegsEnabled) traps.Add("kegs");
            for (int i = traps.Count - 1; i > 0; i--) { int j = rng.Next(i + 1); var t = traps[i]; traps[i] = traps[j]; traps[j] = t; }
            int budget = raiders ? rng.Next(3) : rng.Next(2);
            var chosen = traps.Take(budget).ToList();
            if (chosen.Contains("dart")) DartTrap(p, w, d, rng);
            WarBannerOnRoof(p, w, d);
            Vector3 door = new Vector3(p.x, 0, p.z - d / 2);   // the keep door; the forecourt lies to its south
            if (orcs && Plan.Scenario != "OrcHold" && (h >> 9) % 2 == 0) FallenSoldiers(door, h);   // owner: none in the longhouse strongholds
            if (chosen.Contains("logs")) HangingLogs(door, rng);
            if (chosen.Contains("kegs")) PowderKegs(door, rng);
            Physics.SyncTransforms();
            Props(door, orcs, raiders, h);
            Physics.SyncTransforms();
            BuildFeatures(p, w, d, true);
        }

        // 0.19.0 (owner): the fort's dealt features (FortDeck, FortLevel.Features), keep first (the graveyard's epitaphs may hint
        // at what the keep hides), then outside. A feature with no room for it is simply left out.
        void BuildFeatures(Vector3 p, float w, float d, bool keep)
        {
            var rng = new System.Random(unchecked((int)(FortDeck.Mix("features", LocationId) & 0x7fffffff)));
            if (keep)
            {
                if (Has(FortDeck.Barricades)) Barricade(p, w, d, rng);
                if (Has(FortDeck.Caltrops)) Caltrops(p, w, d, rng);
                if (RottenPatch != null && Clear(RottenPatch.transform.localPosition + Vector3.up * 1.0f, new Vector3(1.7f, 1.6f, 1.7f), "Rotten floorboard")) ArmRottenFloor();
                if (Has(FortDeck.Tunnel)) TunnelHatchIn(p, w, d, rng);
                if (Has(FortDeck.LeverPuzzle)) LeverPuzzle(p, w, d, rng);
                TreasureScrap(p, w, d, rng);
                Physics.SyncTransforms();
            }
            if (Has(FortDeck.MurderHoles)) MurderHoles();
            if (Has(FortDeck.Barrels)) RollingBarrels(rng);
            if (Has(FortDeck.SpikePit)) SpikePit(rng);
            if (TunnelHatch != null) BuildTunnelWell(rng);
            if (Has(FortDeck.Graveyard)) BuildGraveyard(rng);
            if (LeverHint != null && EpitaphHint != LeverHint) LeverNote(p, d);
            BuildCairn(rng);
            if (FortDeck.HasCaptive(LocationId)) CaptiveCageIn(rng);
            if (Has(FortDeck.Kennels)) Kennels(rng);
            Physics.SyncTransforms();
            if (Features.Count > 0 || CaptiveCage != null || mapSet != null)
                Debug.Log("[Forts] " + Plan.Source + " features: " + string.Join(", ", Features.OrderBy(f => f).ToArray()) + (CaptiveCage != null ? ", captive" : "") + (mapSet != null ? ", map " + string.Join("/", mapSet.Select(i => i.ToString()).ToArray()) : ""));
        }

        // A free spot of open courtyard (fort-local floor point) near the keep's forecourt: random tries, first one that fits.
        bool FindSpot(Vector3 door, System.Random rng, float xRange, float zNear, float zFar, Vector3 room, out Vector3 floor)
        {
            floor = Vector3.zero;
            for (int tries = 0; tries < 60; tries++)
            {
                Vector3 at = door + new Vector3((float)(rng.NextDouble() * 2 - 1) * xRange, 0, -(zNear + (float)rng.NextDouble() * (zFar - zNear)));
                if (!InsideWalls(at) || !Ground(at, out floor)) continue;
                if (Clear(floor + Vector3.up * (room.y / 2 + 0.05f), room)) return true;
            }
            return false;
        }

        // Courtyard ground (fort-local) at a spot, if it is level paving or terrain near the fort floor.
        bool Ground(Vector3 local, out Vector3 floor)
        {
            floor = local; RaycastHit hit;
            if (!Physics.Raycast(transform.TransformPoint(local + Vector3.up * 3), Vector3.down, out hit, 4.5f, ~0, QueryTriggerInteraction.Ignore) || hit.normal.y < 0.9f) return false;
            floor = transform.InverseTransformPoint(hit.point);
            return Mathf.Abs(floor.y) < 0.5f;
        }

        // Owner (0.17.1/0.17.2): orc keeps recently taken from the province's garrison. Fallen soldiers lie scattered across the
        // courtyard in their own death poses (owner-edited sprites: never the enemy's death sprite) and one
        // hangs from a gibbet where there is room. Daggerfall soldiers in High Rock, Redguards in Hammerfell. Archives 9456/9457
        // (Daggerfall, HD/vanilla) and 9458/9459 (Redguard), records 0-1 lying, 2 hanged; they follow Soldiers / Sprites.
        public const int FallenDaggerfall = 9456, FallenRedguard = 9458, FallenHanged = 2;
        public int FallenSoldierCount { get; private set; }
        public GameObject FallenGibbet { get; private set; }
        internal static int FallenArchive(int hd) { return hd + (FortSoldierRegistry.Vanilla ? 1 : 0); }
        void FallenSoldiers(Vector3 door, uint h)
        {
            int hd = !string.IsNullOrEmpty(Plan.DesertPalette) ? FallenRedguard : FallenDaggerfall;
            var rng = new System.Random((int)(h & 0x7fffffff));
            var placed = new System.Collections.Generic.List<Vector3>();
            for (int tries = 0; tries < 160 && FallenSoldierCount < 6; tries++)
            {
                Vector3 at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 3), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 3));
                Vector3 floor;
                if (!InsideWalls(at) || placed.Any(q => Vector3.Distance(q, at) < 4) || !Ground(at, out floor) ||
                    !Clear(floor + Vector3.up * 0.6f, new Vector3(2.4f, 1.0f, 1.4f))) continue;
                int record = FallenSoldierCount < FallenHanged ? FallenSoldierCount : rng.Next(FallenHanged);   // every pose appears before any repeats
                var corpse = PlaceFlat("Fallen soldier " + hd + " " + record, FallenArchive(hd), record, floor + Vector3.up * 0.02f, transform);
                if (rng.NextDouble() < 0.5) corpse.transform.localScale = new Vector3(-1, 1, 1);   // some lie the other way
                placed.Add(at); FallenSoldierCount++;
            }
            // A gibbet: a post with an arm; the hanged soldier's rope meets the arm's end.
            for (int tries = 0; tries < 60 && FallenGibbet == null; tries++)
            {
                Vector3 at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 4), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 4));
                Vector3 floor;
                if (!InsideWalls(at) || placed.Any(q => Vector3.Distance(q, at) < 4) || !Ground(at, out floor) ||
                    !Clear(floor + Vector3.up * 2.0f, new Vector3(2.0f, 3.9f, 1.0f))) continue;
                const float arm = 3.6f;
                var gibbet = new GameObject("Gibbet"); gibbet.transform.SetParent(transform, false);
                Box("Gibbet post", floor + new Vector3(-0.6f, arm / 2 + 0.1f, 0), new Vector3(0.24f, arm + 0.2f, 0.24f), 2).transform.SetParent(gibbet.transform, true);
                Box("Gibbet arm", floor + new Vector3(-0.05f, arm + 0.1f, 0), new Vector3(1.35f, 0.2f, 0.2f), 2).transform.SetParent(gibbet.transform, true);
                Box("Gibbet brace", floor + new Vector3(-0.35f, arm - 0.3f, 0), new Vector3(0.7f, 0.12f, 0.12f), 2, null, Quaternion.Euler(0, 0, -45)).transform.SetParent(gibbet.transform, true);
                var hanged = PlaceFlat("Fallen soldier " + hd + " " + FallenHanged, FallenArchive(hd), FallenHanged, floor, transform);
                float tall = hanged.GetComponent<DaggerfallBillboard>().Summary.Size.y;
                hanged.transform.localPosition += Vector3.up * Mathf.Max(0.15f, arm - tall);   // the rope's top meets the arm
                FallenGibbet = gibbet; FallenSoldierCount++;
            }
        }

        // Dark Messiah style (owner, 0.17.1): a bundle of logs hangs from a timber gantry in the forecourt. Shoot or strike the
        // rope (or cut it in Grab mode) and the logs crash down on whoever stands beneath. Once; the fallen logs stay.
        public DungeonMover LogDrop { get; private set; }
        public DungeonTrigger LogShot { get; private set; }
        public GameObject LogRope { get; private set; }
        public Vector3 LogLandingPoint { get; private set; }
        void HangingLogs(Vector3 door, System.Random rng)
        {
            Vector3 floor;
            if (!FindSpot(door, rng, 9f, 4.8f, 12f, new Vector3(4.6f, 4.3f, 1.4f), out floor)) return;
            foreach (float side in new[] { -1f, 1f })
                Box("Gantry post", floor + new Vector3(side * 2.0f, 2.1f, 0), new Vector3(0.26f, 4.2f, 0.26f), 2);
            Box("Gantry beam", floor + new Vector3(0, 4.25f, 0), new Vector3(4.3f, 0.28f, 0.28f), 2);
            var rope = Box("Hanging logs rope", floor + new Vector3(0, 3.55f, 0), new Vector3(0.22f, 1.1f, 0.22f), 2); LogRope = rope;
            var hemp = DungeonArt.Material(DungeonArt.Burlap()); owned.Add(hemp);   // textured: every fort renderer carries a texture
            rope.GetComponent<Renderer>().sharedMaterial = hemp;
            var bundle = MovingPart("Hanging logs", floor + new Vector3(0, 2.7f, 0));
            foreach (var log in new[] { new Vector3(-0.2f, 0, 0), new Vector3(0.2f, 0, 0), new Vector3(0, 0.33f, 0) })
                Box("Hanging log", log, new Vector3(0.36f, 0.36f, 2.6f), 2, bundle);
            foreach (float z in new[] { -0.8f, 0.8f })
                Box("Hanging logs band", new Vector3(0, 0.12f, z), new Vector3(0.8f, 0.72f, 0.06f), 4, bundle).GetComponent<Collider>().enabled = false;
            Vector3 up = bundle.localPosition; float fall = 2.5f;
            LogLandingPoint = floor;
            LogDrop = Session.AddMover("gimmick-logs-drop", 0, fall, 9f, 0, false, v => { bundle.localPosition = up + Vector3.down * v; rope.SetActive(v < 0.01f); });
            var thud = AudioAt(bundle);
            System.Action drop = () =>
            {
                if (LogDrop.Motion.State.Target > 0) return;
                DaggerfallUI.AddHUDText("The rope parts and the logs crash down!");
                thud.PlayOneShot(SoundClips.SwingHighPitch);   // the rope parts with a whip-crack
                LogDrop.OpenPermanently();
                StartCoroutine(After(0.3f, () =>
                {
                    thud.PlayOneShot(SoundClips.FallHard);
                    // From above the landed logs: they must not shield the people they land on.
                    DungeonExplosion.Detonate(transform.TransformPoint(floor + Vector3.up * 1.5f), 2.4f, 30, GameManager.Instance.PlayerEntityBehaviour);
                }));
            };
            // 0.18.0 (owner): the rope is thin and out of easy reach, so the logs themselves answer to grab mode and strikes too
            // (a click on any timber of the bundle cuts them loose).
            LogShot = Session.AddAttackTrigger(rope, "gimmick-logs-shot", true, drop);
            int part = 0;
            foreach (var log in bundle.GetComponentsInChildren<Collider>().Where(c => c.enabled).Select(c => c.gameObject).ToArray())
                Session.AddAttackTrigger(log, "gimmick-logs-part-" + part++, true, drop);
        }

        // Dark Messiah style (owner, 0.17.1): powder kegs stacked by the keep. Strike or shoot one and they blow up,
        // hurting everyone nearby. Once; afterwards only scorched staves remain.
        public DungeonMover KegBlast { get; private set; }
        public DungeonTrigger KegShot { get; private set; }
        public GameObject KegStack { get; private set; }
        public int KegVictims { get; private set; }
        void PowderKegs(Vector3 door, System.Random rng)
        {
            Vector3 floor;
            if (!FindSpot(door, rng, 12f, 1.8f, 12f, new Vector3(1.9f, 1.5f, 1.3f), out floor)) return;
            var stack = new GameObject("Powder kegs"); stack.transform.SetParent(transform, false); stack.transform.localPosition = floor; KegStack = stack;
            movingGeometry.Add(stack.transform);
            var before = transform.Cast<Transform>().ToList();
            foreach (var at in new[] { new Vector3(-0.4f, 0, 0), new Vector3(0.4f, 0, 0), new Vector3(0, 0.92f, 0) })
            {
                Vector3 c = floor + at;
                Prism("Powder keg", c, 0.36f, 12, 0, c.y, c.y + 0.9f, 2, true);
                foreach (float band in new[] { 0.15f, 0.75f })
                    Prism("Powder keg band", c, 0.375f, 12, 0, c.y + band, c.y + band + 0.06f, 4, false);
                KegWarning(c);
            }
            // Prism builds under the fort root: gather the new keg pieces under the stack.
            foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t) && t != stack.transform).ToArray())
                t.SetParent(stack.transform, true);
            var target = new GameObject("Powder kegs target"); target.transform.SetParent(stack.transform, false);
            target.transform.localPosition = Vector3.up * 0.9f; target.AddComponent<BoxCollider>().size = new Vector3(1.6f, 1.8f, 0.8f);
            var scorch = Box("Scorched staves", floor + Vector3.up * 0.04f, new Vector3(1.4f, 0.06f, 1.0f), 4); scorch.GetComponent<Collider>().enabled = false;
            KegBlast = Session.AddMover("gimmick-kegs", 0, 1, 50f, 0, false, v => { stack.SetActive(v < 0.5f); scorch.SetActive(v >= 0.5f); });
            var boom = AudioAt(scorch.transform);
            KegShot = Session.AddAttackTrigger(target, "gimmick-kegs-shot", true, () =>
            {
                if (KegBlast.Motion.State.Target > 0) return;
                KegBlast.OpenPermanently();
                stack.SetActive(false); scorch.SetActive(true);   // gone before the blast, or the kegs would shield their own victims
                boom.PlayOneShot(SoundClips.SpellImpactFire);
                KegVictims = DungeonExplosion.Detonate(transform.TransformPoint(floor + Vector3.up * 0.8f), 3.4f, 35, GameManager.Instance.PlayerEntityBehaviour);
                StartCoroutine(Flash(transform.TransformPoint(floor + Vector3.up * 1.2f)));
                // Owner (2026-11-15): each keg bursts into scorched shrapnel.
                foreach (var keg in new[] { new Vector3(-0.4f, 0.45f, 0), new Vector3(0.4f, 0.45f, 0), new Vector3(0, 1.37f, 0) }) Splinter(transform.TransformPoint(floor + keg), true);
            });
        }

        // Owner (0.18.0): a red painted X on each keg, on four sides (each X wraps over three of the keg's twelve faces).
        void KegWarning(Vector3 c)
        {
            var mark = DungeonArt.Material(DungeonArt.KegMark()); owned.Add(mark);
            var v = new System.Collections.Generic.List<Vector3>(); var uv = new System.Collections.Generic.List<Vector2>(); var tris = new System.Collections.Generic.List<int>();
            const float r = 0.364f, y0 = 0.24f, y1 = 0.72f;
            for (int quarter = 0; quarter < 4; quarter++)
                for (int i = 0; i < 3; i++)
                {
                    float a0 = quarter * 90 + i * 30 - 45, a1 = a0 + 30; int k = v.Count;
                    v.AddRange(new[] { Around(c, r, a0, c.y + y0), Around(c, r, a0, c.y + y1), Around(c, r, a1, c.y + y1), Around(c, r, a1, c.y + y0) });
                    uv.AddRange(new[] { new Vector2(i / 3f, 0), new Vector2(i / 3f, 1), new Vector2((i + 1) / 3f, 1), new Vector2((i + 1) / 3f, 0) });
                    tris.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                }
            var go = MeshObject("Powder keg warning", v, uv, tris, 2, false);
            go.GetComponent<MeshRenderer>().sharedMaterial = mark;
        }

        // Low-poly props from Dungeon Systems (owner, 0.17.1; textures follow its Textures / Resolution): orc totems flank the
        // forecourt of orc keeps, raiders keep a supply pile there, and a weapon rack stands against the keep beside its door.
        public readonly System.Collections.Generic.List<GameObject> Props3D = new System.Collections.Generic.List<GameObject>();
        void Props(Vector3 door, bool orcs, bool raiders, uint h)
        {
            if (orcs)
                foreach (float x in new[] { -3.2f, 3.2f })
                    Prop(DungeonArt.OrcTotem, "Orc war totem", door + new Vector3(x, 0, -7.5f), new Vector3(0.8f, 3.0f, 0.8f));
            if (raiders)
                foreach (float x in (h >> 15) % 2 == 0 ? new[] { 6.5f, -6.5f } : new[] { -6.5f, 6.5f })
                    if (Prop(DungeonArt.SupplyPile, "Supply pile", door + new Vector3(x, 0, -3.2f), new Vector3(2.3f, 1.6f, 1.8f))) break;
            foreach (float x in (h >> 16) % 2 == 0 ? new[] { 2.6f, -2.6f } : new[] { -2.6f, 2.6f })
                if (Prop(DungeonArt.WeaponRack, "Weapon rack", door + new Vector3(x, 0, -0.45f), new Vector3(2.0f, 1.6f, 0.7f))) break;
        }
        bool Prop(System.Func<string, Transform, GameObject> make, string name, Vector3 at, Vector3 room)
        {
            Vector3 floor;
            if (!Ground(at, out floor) || !Clear(floor + Vector3.up * (room.y / 2 + 0.05f), room)) return false;
            var go = make(name, transform); go.transform.localPosition = floor; Props3D.Add(go);
            Physics.SyncTransforms();
            return true;
        }

        IEnumerator After(float seconds, System.Action action) { yield return new WaitForSeconds(seconds); action(); }
        IEnumerator Flash(Vector3 at)
        {
            var go = new GameObject("Powder flash"); go.transform.position = at;
            var light = go.AddComponent<Light>(); light.type = LightType.Point; light.color = new Color(1f, 0.6f, 0.25f); light.range = 9;
            for (float t = 0; t < 0.6f; t += Time.deltaTime) { light.intensity = 6 * (1 - t / 0.6f); yield return null; }
            Destroy(go);
        }

        // Nothing solid or drawn inside a fort-local axis-aligned box, apart from the named pieces (walls and floors).
        bool Clear(Vector3 centre, Vector3 size, params string[] allowed)
        {
            var world = WorldBounds(centre, size);
            foreach (var c in Physics.OverlapBox(world.center, world.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore))
                if (!allowed.Contains(c.name) && !(c is TerrainCollider)) return false;
            foreach (var r in GetComponentsInChildren<Renderer>())
                if (r.enabled && !allowed.Contains(r.name) && r.bounds.Intersects(world)) return false;
            return true;
        }

        // The false wall's front face (fort-local x) and length, when one was built: the dart trap's slot sits in it.
        float falseWallX = float.NaN, falseWallZ0, falseWallZ1;

        // Owner (0.17.1): the cache hides behind a false wall built 1.2 m in front of the keep's east wall, in the same
        // stone and brick phase, so the hall just looks a little narrower. A door-sized section of it sinks into the floor.
        void SecretCache(Vector3 p, float w, float d)
        {
            float wallX = p.x + w / 2 - 0.7f;   // inner face of the east wall
            const float depth = 1.2f, thick = 0.25f, top = 4.25f, doorW = 1.4f, doorH = 2.2f;
            string[] keepParts = { "Keep east wall", "Keep paving", "Keep north wall", "Keep entry pier", "Keep second floor", "Keep stair landing" };
            float zMin = p.z - d / 2 + 0.7f, zMax = p.z + d / 2 - 0.7f;
            // The strip the false wall encloses must be empty to the ceiling, with room to stand in front of it.
            float runStart = float.NaN, bestA = 0, bestB = -1;
            for (float z = zMin + 0.1f; z <= zMax - 0.1f + 0.001f; z += 0.2f)
            {
                bool ok = Clear(new Vector3(wallX - depth / 2, 2.1f, z), new Vector3(depth, 3.9f, 0.2f), keepParts) &&
                    Clear(new Vector3(wallX - depth - 0.45f, 1.1f, z), new Vector3(0.9f, 2.0f, 0.2f), keepParts);
                if (ok && float.IsNaN(runStart)) runStart = z;
                if ((!ok || z + 0.2f > zMax - 0.1f + 0.001f) && !float.IsNaN(runStart))
                {
                    float end = ok ? z : z - 0.2f;
                    if (end - runStart > bestB - bestA) { bestA = runStart; bestB = end; }
                    runStart = float.NaN;
                }
            }
            float z0 = bestA - 0.1f, z1 = bestB + 0.1f;
            if (z1 - z0 < 3.4f) return;
            float zc = (z0 + z1) / 2, front = wallX - depth + thick / 2;
            Box("False east wall", new Vector3(front, top / 2, (z0 + zc - doorW / 2) / 2), new Vector3(thick, top, zc - doorW / 2 - z0), 0);
            Box("False east wall", new Vector3(front, top / 2, (zc + doorW / 2 + z1) / 2), new Vector3(thick, top, z1 - zc - doorW / 2), 0);
            Box("False east wall", new Vector3(front, (doorH + top) / 2, zc), new Vector3(thick, top - doorH, doorW), 0);
            foreach (float zEnd in new[] { z0 + thick / 2, z1 - thick / 2 })   // the ends, back to the real wall
                Box("False east wall", new Vector3(wallX - depth / 2 + thick / 2, top / 2, zEnd), new Vector3(depth - thick, top, thick), 0);
            falseWallX = front - thick / 2; falseWallZ0 = z0; falseWallZ1 = z1;
            // The door: built in place (same brick phase as the wall around it), then hung on its mover.
            var door = MovingPart("Hidden door", new Vector3(front, doorH / 2, zc));
            Box("False east wall", new Vector3(front, doorH / 2, zc), new Vector3(thick, doorH, doorW - 0.02f), 0).transform.SetParent(door, true);
            Vector3 closed = door.localPosition;
            CacheSlab = Session.AddMover("gimmick-cache-slab", 0, doorH + 0.05f, 0.8f, 0, false, v => door.localPosition = closed + Vector3.down * v);
            MotionSound(door, CacheSlab, doorH, SoundClips.ActivateGrind, SoundClips.ActivateGrind);
            var alcoveFloor = Box("Hidden alcove floor", new Vector3(wallX - (depth - thick) / 2, 0.075f, zc), new Vector3(depth - thick - 0.1f, 0.03f, doorW - 0.2f), 3);
            CacheSecret = Session.AddSecret(alcoveFloor, "gimmick-cache-secret"); AlcoveFloor = alcoveFloor;
            // 1.0.3 (owner playtest): no floor flat (the keep's water barrel) stands in the alcove or in front of its door.
            foreach (var flat in GetComponentsInChildren<Billboard>())
            {
                Vector3 at = transform.InverseTransformPoint(flat.transform.position);
                if (at.y < 1.0f && at.x > front - 1.8f && at.x < wallX + 0.1f && Mathf.Abs(at.z - zc) < doorW / 2 + 0.9f)
                {
                    foreach (var r in flat.GetComponentsInChildren<Renderer>()) r.enabled = false;   // Clear() ignores it from now on
                    Destroy(flat.gameObject);
                }
            }
            // A loose stone in the same masonry, standing 4 cm proud beside the door: findable, not obvious.
            var stone = Box("Loose stone", new Vector3(falseWallX - 0.02f, 1.25f, zc + doorW / 2 + 0.4f), new Vector3(0.08f, 0.17f, 0.22f), 0);
            var stoneAudio = AudioAt(stone.transform);
            Vector3 chest = new Vector3(wallX - 0.45f, 0.08f, zc);
            CacheStone = Session.AddTrigger(stone, "gimmick-cache-stone", true, () =>
            {
                stoneAudio.PlayOneShot(SoundClips.ButtonClick);
                CacheSlab.OpenPermanently();
                CacheChest(chest);
                DaggerfallUI.AddHUDText("Part of the wall grinds down into the floor.");
            });
        }

        void CacheChest(Vector3 local)
        {
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, transform.TransformPoint(local), transform,
                205, 21, DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior; loot.customDrop = true; loot.name = "Hidden cache chest";
            var rng = new System.Random(LocationId);
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(120 + rng.Next(160)));
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomPotion());
        }

        // 0.18.0 (owner): the dart trap sits on a random storey of the keep, not always at the entrance. Storey 0 keeps the flagstone
        // between door and stair; upper storeys take a random free spot on the east half of the floor.
        public int DartStorey { get; private set; } = -1;
        void DartTrap(Vector3 p, float w, float d, System.Random rng)
        {
            var storeys = Enumerable.Range(0, KeepFloorCount).OrderBy(k => rng.Next()).ToList();
            foreach (int k in storeys)
                if (DartTrapOn(p, w, d, k, rng)) { DartStorey = k; return; }
        }

        bool DartTrapOn(Vector3 p, float w, float d, int storey, System.Random rng)
        {
            float wallX = p.x + w / 2 - 0.7f, floorY = storey == 0 ? 0.06f : KeepLevel(storey);
            Vector3 plate = Vector3.zero; bool found = false;
            if (storey == 0)
            {
                plate = new Vector3(p.x - 1.2f, 0.075f, p.z - d / 2 + 1.75f);
                found = Clear(plate + Vector3.up * 0.6f, new Vector3(1.3f, 1.0f, 1.3f), "Keep paving");
            }
            else
                for (int tries = 0; tries < 40 && !found; tries++)
                {
                    plate = new Vector3(p.x + (float)rng.NextDouble() * (w / 2 - 1.8f), floorY + 0.015f, p.z + ((float)rng.NextDouble() * 2 - 1) * (d / 2 - 1.2f));
                    RaycastHit under;
                    // Solid deck right under the plate (not a stair well), and room to stand on it.
                    found = Physics.Raycast(transform.TransformPoint(plate + Vector3.up * 0.4f), Vector3.down, out under, 0.6f, ~0, QueryTriggerInteraction.Ignore) &&
                        Mathf.Abs(transform.InverseTransformPoint(under.point).y - floorY) < 0.05f &&
                        Clear(plate + Vector3.up * 0.9f, new Vector3(1.3f, 1.2f, 1.3f));
                }
            if (!found) return false;
            bool inFalse = storey == 0 && !float.IsNaN(falseWallX) && plate.z > falseWallZ0 + 0.3f && plate.z < falseWallZ1 - 0.3f;
            Vector3 slot = new Vector3((inFalse ? falseWallX : wallX) - 0.02f, floorY + 1.2f, plate.z);
            // A wall must stand behind the slot, and the darts must have a clear flight across the hall.
            if (!Physics.Raycast(transform.TransformPoint(slot + Vector3.left * 0.3f), transform.right, 0.7f, ~0, QueryTriggerInteraction.Ignore)) return false;
            if (Physics.Linecast(transform.TransformPoint(slot + Vector3.left * 0.2f), transform.TransformPoint(plate + Vector3.up * 1.0f), ~0, QueryTriggerInteraction.Ignore)) return false;
            Box("Dart slot", slot, new Vector3(0.04f, 0.07f, 0.34f), 4).GetComponent<Collider>().enabled = false;
            var mount = new GameObject("Dart trap mount"); mount.transform.SetParent(transform, false);
            mount.transform.localPosition = slot + Vector3.left * 0.15f; mount.transform.localRotation = Quaternion.LookRotation(Vector3.left);
            DartTurret = mount.AddComponent<DungeonTurret>(); DartTurret.Configure(3, 22, 20);   // three darts, 9 damage in all: a sting, not a death at level 1
            DartTurret.Fired += dart => { dart.AlignToVelocity = true; dart.transform.localScale = new Vector3(0.035f, 0.035f, 0.32f); DartsFired++; };
            var stone = Box("Worn flagstone", plate, new Vector3(1.0f, 0.03f, 1.0f), 3); DartFlagstone = stone;
            var click = AudioAt(stone.transform); var twang = AudioAt(mount.transform);
            DartPlate = Session.AddTouchplate(stone, "gimmick-dart-plate", true, () =>
            {
                click.PlayOneShot(SoundClips.ButtonClick);
                DaggerfallUI.AddHUDText("Something clicks underfoot.");
                StartCoroutine(Volley(twang, transform.TransformPoint(plate + Vector3.up * 1.0f)));
            });
            return true;
        }

        // 1.0.3 (owner playtest): the darts fly one fixed line, from the slot across the flagstone, wherever the player went.
        IEnumerator Volley(DaggerfallAudioSource twang, Vector3 aim)
        {
            for (int i = 0; i < 3; i++)
            {
                yield return new WaitForSeconds(i == 0 ? 0.25f : 0.3f);
                if (DartTurret == null || GameManager.Instance.PlayerEntity.CurrentHealth <= 0) yield break;
                twang.PlayOneShot(SoundClips.ArrowShoot);
                DartTurret.FireAt(aim);
            }
        }

        // 0.18.0 (owner): a proper flag (not a waving banner) on the roof pole: the banner's emblem on a torn, dirty swallow-tailed
        // field, rigid with its folds baked in. Flags on the east poles fly inward so none overhangs the edge.
        void WarBannerOnRoof(Vector3 p, float w, float d)
        {
            string art = BannerArt(0);
            if (art != "orc_banner" && art != "bandit_banner") return;
            float roof = KeepLevel(KeepFloorCount);
            foreach (float sx in new[] { 1f, -1f })
                foreach (float sz in new[] { 1f, -1f })
                {
                    Vector3 foot = p + new Vector3(sx * (w / 2 - 1.2f), roof, sz * (d / 2 - 1.2f));
                    if (!Clear(foot + Vector3.up * 1.8f, new Vector3(0.6f, 3.2f, 0.6f))) continue;
                    var pole = Box("War banner pole", foot + Vector3.up * 1.65f, new Vector3(0.09f, 3.3f, 0.09f), 2);
                    pole.GetComponent<Collider>().enabled = false;
                    // Owner (2026-11-16): waves like Fort Karis's flags when Dungeon Systems' AnimateBanners is on (was rigid since 0.18.0).
                    WarBanner = DungeonArt.Flag("War flag", transform, art.Replace("_banner", "_flag"), foot + new Vector3(0.05f * -sx, 3.2f, 0), 1.5f);
                    if (WarBanner != null && sx > 0) WarBanner.transform.localRotation = Quaternion.Euler(0, 180, 0);
                    return;
                }
        }
    }
}
