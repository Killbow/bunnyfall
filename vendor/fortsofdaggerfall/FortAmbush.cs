using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 traps (owner request 2026-11-15), dealt across the dungeon forts by FortDeck:
    //  murder holes over the gate passage, a rotten stretch of wall walk, plank barricades in the keep, caltrops on a keep floor,
    //  barrels rolled down the wall stair (some powder kegs) and rotten floorboards on the first storey.
    // The traps that hurt the player detonate with no source (DungeonExplosion skips its source).
    public partial class FortLevel
    {
        HashSet<string> features;
        bool Raiders { get { return dungeonType == DaggerfallConnect.DFRegion.DungeonTypes.OrcStronghold || dungeonType == DaggerfallConnect.DFRegion.DungeonTypes.HumanStronghold; } }
        bool DungeonFort { get { return !Plan.Town && string.IsNullOrEmpty(Plan.Special) && Plan.Scenario != "Daedric" && Plan.Scenario != "OrcHold"; } }
        // This fort's dealt 0.19.0 features (FortDeck), fixed once the blueprint is read.
        internal HashSet<string> Features
        {
            get
            {
                if (features == null) features = Plan.Scenario == "Daedric" || Plan.Scenario == "OrcHold" ? new HashSet<string>() : FortDeck.For(LocationId, Fits, Raiders ? 4 : 3);   // 1.0.5: a Daedric ruin has no fort traps
                return features;
            }
        }
        bool Has(string feature) { return Features.Contains(feature); }
        bool Fits(string feature)
        {
            if (!DungeonFort) return false;
            // 0.20.0: a timber fort has no stone wall walk or wall stair.
            if (Timber && (feature == FortDeck.Rampart || feature == FortDeck.Barrels)) return false;
            // 1.0.8: the pit lies just past the walls, which on a raised fort (Mesa, Hill, Ridge, Spire) is the hill's slope.
            if (feature == FortDeck.SpikePit && (Plan.Scenario == "Mesa" || Plan.Scenario == "Hill" || Plan.Scenario == "Ridge" || Plan.Scenario == "Spire")) return false;
            switch (feature)
            {
                case FortDeck.Rampart: return Plan.Cells.Any(k => k == 10 || k == 12);
                case FortDeck.Slaughterfish: return Plan.Cells.Any(k => k == MoatCell);
                case FortDeck.Kennels: return Raiders;
                case FortDeck.Barrels: return Plan.StairTop.y - Plan.StairFoot.y > 2;
                // 0.21.0 (owner 2026-11-16): orc and brigand forts keep the door planks in only half of their keeps, and there the planks
                // hold monsters in (KeepContained); the stair planks are gone from them. Other keeps (undead) keep both kinds.
                case FortDeck.Barricades: return HasGimmickKeep && (!Raiders || FortDeck.Mix("ContainedKeep", LocationId) % 2 == 0);
                case FortDeck.Caltrops: case FortDeck.RottenFloor:
                case FortDeck.Tunnel: case FortDeck.LeverPuzzle: return HasGimmickKeep;
                default: return true;
            }
        }
        // 1.0.5: plates answer to enemies too; a message about "you" only when it was the player who trod on it.
        internal static bool PlayerTrod { get { var a = DungeonTouchplate.LastActor; return a == null || a == GameManager.Instance.PlayerEntityBehaviour; } }
        static void Hurt(int amount, string message)
        {
            var player = GameManager.Instance.PlayerEntity;
            if (player.GodMode || player.CurrentHealth <= 0) return;
            player.DecreaseHealth(amount);
            if (!string.IsNullOrEmpty(message)) DaggerfallUI.AddHUDText(message);
        }
        static Vector3 PlayerFeet
        {
            get { var c = GameManager.Instance.PlayerController; return c.transform.position + c.center + Vector3.down * (c.height / 2); }
        }

        // --- Murder holes ---------------------------------------------------------------------------------------------------
        // Three slots in the soffit of the main gate's inner passage; a flagstone just inside the portcullis lets a stone fall
        // through each of them, once.
        public DungeonTrigger MurderPlate { get; private set; }
        public Vector3 MurderFloor { get; private set; }
        public int MurderHits { get; private set; } = -1;
        void MurderHoles()
        {
            var b = Plan.Buildings.First(g => g.Kind >= 40 && g.Kind <= 43 && g.Step == Plan.MainGateStep);
            var p = Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f); var rotation = Quaternion.Euler(0, b.Yaw, 0);
            float d = (b.Yaw % 180 != 0 ? b.Width : b.Depth) * S, z0 = 0.4f, z1 = d / 2 - 0.15f;
            if (z1 - z0 < 0.9f) return;
            Vector3 centre = p + rotation * new Vector3(0, 0, (z0 + z1) / 2), floor;
            if (!Ground(centre, out floor)) return;
            var holes = new List<Vector3>();
            foreach (float x in new[] { -1.05f, 0f, 1.05f })
            {
                Vector3 at = p + rotation * new Vector3(x, 2.985f, (z0 + z1) / 2); holes.Add(at);
                Box("Murder hole", at, new Vector3(0.42f, 0.03f, 0.42f), 4, null, rotation).GetComponent<Collider>().enabled = false;
            }
            var stone = Box("Gate passage flagstone", floor + Vector3.up * 0.015f, new Vector3(3.0f, 0.03f, z1 - z0), 3, null, rotation);
            MurderFloor = floor;
            var audio = AudioAt(stone.transform);
            MurderPlate = Session.AddTouchplate(stone, "gimmick-murder-holes", true, () =>
            {
                audio.PlayOneShot(SoundClips.ActivateGrind);
                if (PlayerTrod) DaggerfallUI.AddHUDText("Something scrapes in the dark above you.");
                StartCoroutine(After(0.55f, () =>
                {
                    foreach (var hole in holes) StartCoroutine(Drop(transform.TransformPoint(hole + Vector3.down * 0.2f), 0.36f));
                    PlayDs("stones-fall.ogg", transform.TransformPoint(floor + Vector3.up * 1.5f));
                    MurderHits = DungeonExplosion.Detonate(transform.TransformPoint(floor + Vector3.up * 1.0f), 2.3f, 12);   // survivable at level 1 (31 health)
                    if (PlayerTrod) DaggerfallUI.AddHUDText("Stones crash down through the murder holes!");
                }));
            });
        }
        // A falling stone (visual only).
        IEnumerator Drop(Vector3 from, float size)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = "Falling stone";
            Destroy(go.GetComponent<Collider>()); go.transform.position = from; go.transform.localScale = Vector3.one * size;
            go.transform.rotation = Random.rotation; go.GetComponent<Renderer>().sharedMaterial = Surface(0);
            for (float t = 0, v = 0; t < 1.0f; t += Time.deltaTime)
            {
                v += 9.8f * Time.deltaTime; go.transform.position += Vector3.down * v * Time.deltaTime;
                if (go.transform.position.y < from.y - 2.8f) break;
                yield return null;
            }
            Destroy(go.GetComponent<MeshFilter>().mesh); Destroy(go);
        }

        // --- Collapsing rampart ---------------------------------------------------------------------------------------------
        // Two cells of wall walk are rebuilt as a solid outer parapet and a rotten timber walk on two beams over an open slot.
        // Treading on the timbers sets them groaning; a second later they give way and drop the walker into the courtyard below.
        readonly HashSet<int> rottenWalk = new HashSet<int>();
        Vector2Int rottenAlong, rottenInside;
        public DungeonCollapse RampartCollapse { get; private set; }
        public GameObject RampartTimbers { get; private set; }
        void PlanRampart()
        {
            if (!Has(FortDeck.Rampart)) return;
            System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
            System.Func<int, int, bool> walk = (x, z) => { int k = kind(x, z); return k == 10 || k == 12; };
            System.Func<int, int, bool> solid = (x, z) => { int k = kind(x, z); return (k >= 10 && k <= 13) || (k >= 30 && k <= 43); };
            // Open field on that side: no wall cell between the walk and the blueprint's edge.
            System.Func<int, int, Vector2Int, bool> field = (x, z, n) =>
            {
                for (int i = 1; ; i++) { int cx = x + n.x * i, cz = z + n.y * i; if (kind(cx, cz) < 0) return true; if (solid(cx, cz)) return false; }
            };
            var rng = new System.Random(unchecked((int)(FortDeck.Mix("rampart", LocationId) & 0x7fffffff)));
            var options = new List<Vector2Int[]>();
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                    foreach (var along in new[] { new Vector2Int(1, 0), new Vector2Int(0, 1) })
                    {
                        if (!Enumerable.Range(-1, 4).All(i => walk(x + along.x * i, z + along.y * i))) continue;
                        var n = new Vector2Int(along.y, along.x);   // perpendicular
                        if (Vector3.Distance(Cell(x + 1f, 6, z + 1f), Plan.StairTop) < 6) continue;
                        // Inside: the open (non-wall) neighbour on the enclosed side. Thick walls (two cells or more) qualify on their
                        // innermost row: the outer side is then more wall, not field.
                        bool plusOpen = !solid(x + n.x, z + n.y) && !solid(x + along.x + n.x, z + along.y + n.y);
                        bool minusOpen = !solid(x - n.x, z - n.y) && !solid(x + along.x - n.x, z + along.y - n.y);
                        Vector2Int inside;
                        if (plusOpen && minusOpen) { bool plus = field(x, z, n), minus = field(x, z, -n); if (plus == minus) continue; inside = plus ? -n : n; }
                        else if (plusOpen && !field(x, z, n)) inside = n;
                        else if (minusOpen && !field(x, z, -n)) inside = -n;
                        else continue;
                        options.Add(new[] { new Vector2Int(x, z), along, inside });
                    }
            if (options.Count == 0) return;
            var pick = options[rng.Next(options.Count)];
            rottenAlong = pick[1]; rottenInside = pick[2];
            rottenWalk.Add(pick[0].y * Plan.Width + pick[0].x);
            rottenWalk.Add((pick[0].y + rottenAlong.y) * Plan.Width + pick[0].x + rottenAlong.x);
        }
        // Curtain run merging (FortLevel.Build) leaves the rotten cells out.
        internal bool RottenWalkCell(int x, int z) { return rottenWalk.Contains(z * Plan.Width + x); }
        void BuildRampart()
        {
            if (rottenWalk.Count == 0) return;
            int first = rottenWalk.Min(); Vector2Int a = new Vector2Int(first % Plan.Width, first / Plan.Width);
            Vector3 along = new Vector3(rottenAlong.x, 0, rottenAlong.y), inside = new Vector3(rottenInside.x, 0, rottenInside.y);
            Vector3 mid = Cell(a.x + 0.5f + rottenAlong.x * 0.5f, 0, a.y + 0.5f + rottenAlong.y * 0.5f);
            float length = 2 * S; const float parapet = 0.5f, top = 6.0f;
            bool alongX = rottenAlong.x != 0;
            System.Func<float, float, float, Vector3> span = (run, height, across) => alongX ? new Vector3(run, height, across) : new Vector3(across, height, run);
            Box("AIV curtain wall", mid - inside * (S / 2 - parapet / 2) + Vector3.up * 3.45f, span(length, 7.3f, parapet), 1);
            float deckWidth = S - parapet; Vector3 deckMid = mid + inside * (parapet / 2);
            var root = MovingPart("Rotten wall walk", deckMid + Vector3.up * top);
            var rotten = Rotten();
            for (int i = 0; i < 6; i++)
            {
                float t = (i + 0.5f) / 6 - 0.5f, tilt = i % 2 == 0 ? 1.5f : -1.2f;   // planks laid across the walk, a little askew
                var plank = Box("Rotten wall walk plank", along * (t * length) + Vector3.down * 0.06f, span(length / 6 - 0.03f, 0.12f, deckWidth), 2, root,
                    alongX ? Quaternion.Euler(0, 0, tilt) : Quaternion.Euler(tilt, 0, 0));
                plank.GetComponent<Renderer>().sharedMaterial = rotten;
            }
            foreach (float side in new[] { -0.4f, 0.4f })
                Box("Rotten wall walk beam", inside * side + Vector3.down * 0.25f, span(length, 0.26f, 0.22f), 2, root).GetComponent<Renderer>().sharedMaterial = rotten;
            RampartTimbers = root.gameObject;
            var creak = AudioAt(root);
            Session.AddTouchplate(root.gameObject, "gimmick-rampart-creak", true, () =>
            {
                PlayDs("rope-creak.ogg", root.position);
                if (PlayerTrod) DaggerfallUI.AddHUDText("The old timbers groan under your weight!");
            });
            RampartCollapse = Session.AddCollapsingFloor("gimmick-rampart", root.gameObject, 1.0f);
            RampartCollapse.Collapsing += () => { creak.PlayOneShot(SoundClips.FallHard); PlankBreak(root.position); };
        }
        // A Dungeon Systems sound (0.9.14 additions: barrel-roll, earth-crumble, stones-fall, caltrop-clink, chain-drop, stakes-impale).
        static void PlayDs(string file, Vector3 at, float volume = 1)
        {
            var clip = DungeonArt.Sound(file);
            if (clip != null) AudioSource.PlayClipAtPoint(clip, at, DaggerfallUnity.Settings.SoundVolume * volume);
        }
        static void PlayDs(string file, Component on)
        {
            var clip = DungeonArt.Sound(file); if (clip == null || on == null) return;
            var source = on.GetComponent<AudioSource>(); if (source == null) source = on.gameObject.AddComponent<AudioSource>();
            source.spatialBlend = 1; source.minDistance = 2; source.maxDistance = 30; source.rolloffMode = AudioRolloffMode.Linear;
            source.PlayOneShot(clip, DaggerfallUnity.Settings.SoundVolume);
        }
        static void PlankBreak(Vector3 at)
        {
            var clip = DungeonArt.Sound("plank-break.ogg");
            if (clip != null) AudioSource.PlayClipAtPoint(clip, at, DaggerfallUnity.Settings.SoundVolume);
        }
        // Rotten timber: the fort's wood darkened and greyed (Dungeon Systems' RottenWood texture).
        Material rottenWood;
        Material Rotten()
        {
            if (rottenWood == null) { rottenWood = DungeonArt.Material(DungeonArt.RottenWood()); owned.Add(rottenWood); }
            return rottenWood;
        }

        // --- Barricades -----------------------------------------------------------------------------------------------------
        // Planks nailed across the keep door or the top of its first flight, an archer posted behind.
        public DungeonBreakable KeepBarricade { get; private set; }
        public GameObject KeepBarricadeObject { get; private set; }
        public Vector3 BarricadeArcher { get; private set; } = new Vector3(float.NaN, 0, 0);
        // 0.21.0: an orc or brigand keep with planks on its door is sealed from outside, with monsters shut in (KeepMonster).
        public bool KeepContained { get { return Raiders && Has(FortDeck.Barricades); } }
        static readonly MobileTypes[][] ContainedThemes = {
            new[] { MobileTypes.SkeletalWarrior, MobileTypes.Zombie, MobileTypes.Mummy },        // the dead
            new[] { MobileTypes.GrizzlyBear, MobileTypes.SabertoothTiger, MobileTypes.Wereboar },  // beasts
            new[] { MobileTypes.Rat, MobileTypes.GiantBat, MobileTypes.Spider },                  // vermin
            new[] { MobileTypes.Harpy, MobileTypes.Imp, MobileTypes.Spriggan } };                 // monsters
        // The creature that stands in for planned inhabitant i of a contained keep (the keep's own inhabitants only).
        MobileTypes KeepMonster(int i)
        {
            var theme = ContainedThemes[FortDeck.Mix("ContainedTheme", LocationId) % ContainedThemes.Length];
            return theme[(int)((FortDeck.Mix("ContainedFoe", LocationId) + (uint)i) % (uint)theme.Length)];
        }
        // 1.0.5 (owner): small fry come in packs - each of their slots holds two or three; larger creatures stay alone.
        static readonly MobileTypes[] SmallFry = { MobileTypes.Rat, MobileTypes.GiantBat, MobileTypes.Spider, MobileTypes.Imp, MobileTypes.Spriggan };
        void Inhabitant(int i)
        {
            Vector3 at = Plan.Enemies[i].Position;
            if (!(KeepContained && InKeep(at))) { Enemy(Plan.Enemies[i].Type, at); return; }
            var kind = KeepMonster(i); Enemy(kind, at);
            if (!SmallFry.Contains(kind)) return;
            int extra = 1 + (int)((FortDeck.Mix("ContainedPack", LocationId) + (uint)i) % 2u);
            for (int k = 0; k < extra; k++) Enemy(kind, at + Quaternion.Euler(0, 120 * k + 40, 0) * Vector3.forward * 0.8f);
        }
        public bool InKeep(Vector3 local)
        {
            var keep = Plan.Buildings.FirstOrDefault(k => k.Kind == 38); if (keep == null) return false;
            Vector3 c = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            return Mathf.Abs(local.x - c.x) < keep.Width * S / 2 && Mathf.Abs(local.z - c.z) < keep.Depth * S / 2;
        }
        void Barricade(Vector3 p, float w, float d, System.Random rng)
        {
            bool door = rng.Next(2) == 0 || Raiders;
            Vector3 centre, behind; float width, height;
            if (door) { centre = new Vector3(p.x, 0.06f, p.z - d / 2 + 0.35f); width = 3.0f; height = 3.4f; behind = centre + new Vector3(0, 0, 3.2f); }
            else
            {
                Vector3 mid = p + new Vector3(-w / 2 + 1.55f, 4.6f, d / 2 - 1.6f);
                centre = mid + new Vector3(0, 0, -0.35f); width = 1.6f; height = 2.3f; behind = mid + new Vector3(2.6f, 0, 0.1f);
            }
            if (Raiders || !Clear(behind + Vector3.up * 1.0f, new Vector3(0.8f, 1.5f, 0.8f), "Keep paving", "Keep second floor", "Keep stair landing")) behind = new Vector3(float.NaN, 0, 0);
            var root = new GameObject("Keep barricade"); root.transform.SetParent(transform, false);
            root.transform.localPosition = centre + Vector3.up * (height / 2); movingGeometry.Add(root.transform);
            var hit = root.AddComponent<BoxCollider>(); hit.size = new Vector3(width, height, 0.3f);
            int planks = Mathf.RoundToInt(height / 0.45f);
            for (int i = 0; i < planks; i++)
            {
                float tilt = (i % 3 - 1) * 7f;
                Box("Barricade plank", new Vector3(0, -height / 2 + 0.22f + i * (height - 0.44f) / Mathf.Max(1, planks - 1), 0), new Vector3(width + 0.2f, 0.22f, 0.06f), 2, root.transform, Quaternion.Euler(0, 0, tilt))
                    .GetComponent<Collider>().enabled = false;
            }
            foreach (float x in new[] { -width / 2 + 0.25f, width / 2 - 0.25f })
                Box("Barricade batten", new Vector3(x, 0, 0.07f), new Vector3(0.12f, height, 0.08f), 2, root.transform).GetComponent<Collider>().enabled = false;
            KeepBarricade = Session.AddBarricade(root, "gimmick-keep-barricade", 6, 10, Raiders ?
                "Planks are nailed across the keep door from outside. Something within scratches at them." : "Planks are nailed across the way.", 10);
            KeepBarricadeObject = root; BarricadeArcher = behind;
        }

        // --- Caltrops -------------------------------------------------------------------------------------------------------
        // Small iron spikes scattered over a patch of keep floor: each step on them hurts (2) and slows the player a while.
        public GameObject CaltropPatch { get; private set; }
        public int CaltropWounds { get; private set; }
        void Caltrops(Vector3 p, float w, float d, System.Random rng)
        {
            Vector3 at = Vector3.zero; bool found = false;
            for (int tries = 0; tries < 40 && !found; tries++)
            {
                at = new Vector3(p.x + ((float)rng.NextDouble() * 2 - 1) * (w / 2 - 2.0f), 0.06f, p.z + ((float)rng.NextDouble() * 2 - 1) * (d / 2 - 2.0f));
                found = Clear(at + Vector3.up * 0.9f, new Vector3(2.2f, 1.6f, 2.2f), "Keep paving") && (at - DartFlagstonePosition()).sqrMagnitude > 4;
            }
            if (!found) return;
            var root = new GameObject("Caltrops"); root.transform.SetParent(transform, false); CaltropPatch = root;
            var before = new HashSet<Transform>(transform.Cast<Transform>());
            for (int i = 0; i < 40; i++)
            {
                Vector3 c = at + new Vector3(((float)rng.NextDouble() * 2 - 1) * 1.0f, 0, ((float)rng.NextDouble() * 2 - 1) * 1.0f);
                Prism("Caltrop", c, 0.075f, 3, (float)rng.NextDouble() * 120, at.y, at.y + 0.12f, 4, false, 0, 0.006f);
            }
            foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t) && t != root.transform).ToArray())
            { t.SetParent(root.transform, true); foreach (var c in t.GetComponentsInChildren<Collider>()) Destroy(c); }
            float last = -10; string slow = null;
            var hazard = root.AddComponent<DungeonHazard>();
            hazard.Configure(0.6f, () =>
            {
                var feet = transform.InverseTransformPoint(PlayerFeet) - at;
                return GameManager.Instance.PlayerController.isGrounded && Mathf.Abs(feet.x) < 1.15f && Mathf.Abs(feet.z) < 1.15f && Mathf.Abs(feet.y) < 0.4f;
            }, () =>
            {
                CaltropWounds++; PlayDs("caltrop-clink.ogg", PlayerFeet);
                Hurt(2, Time.time - last > 4 ? "Caltrops! Iron spikes bite through your boots." : null); last = Time.time;
                var speed = GameManager.Instance.SpeedChanger;
                if (slow == null && speed != null && speed.AddWalkSpeedMod(out slow, 0.5f))
                    StartCoroutine(After(3f, () => { if (slow != null) { speed.RemoveSpeedMod(slow); slow = null; } }));
            });
            // 1.0.5 (owner): enemies crossing the caltrops are hurt too (Gimmicks > EnemiesSetOffTraps).
            var hazardEnemies = root.AddComponent<DungeonHazard>();
            System.Func<IEnumerable<DaggerfallEntityBehaviour>> onCaltrops = () => DaggerfallWorkshop.ActiveGameObjectDatabase.GetActiveEnemyBehaviours().Where(e =>
            {
                if (e == null || e.Entity == null || e.Entity.CurrentHealth <= 0) return false;
                var cc = e.GetComponent<CharacterController>(); if (cc == null) return false;
                var f = transform.InverseTransformPoint(cc.transform.position + cc.center + Vector3.down * (cc.height / 2)) - at;
                return Mathf.Abs(f.x) < 1.15f && Mathf.Abs(f.z) < 1.15f && Mathf.Abs(f.y) < 0.4f;
            });
            hazardEnemies.Configure(0.6f, () => DungeonTouchplate.EnemiesTrigger && onCaltrops().Any(), () =>
            {
                foreach (var e in onCaltrops().ToList()) { e.Entity.DecreaseHealth(2); CaltropWounds++; }
                PlayDs("caltrop-clink.ogg", transform.TransformPoint(at));
            });
        }
        Vector3 DartFlagstonePosition() { return DartFlagstone != null ? DartFlagstone.transform.localPosition : Vector3.one * 1e4f; }

        // --- Rolling barrels ------------------------------------------------------------------------------------------------
        // Owner (2026-11-15): on the wall stair, no longer in the keep. A barrel stands upright at the stair head as the warning;
        // a tread about a third of the way up sends three barrels rolling down from the landing, one or two of them powder kegs
        // (red X). A barrel bursts into staves on the first thing it meets (the player, a soldier, anything standing up into its
        // path, or the foot of its run); a keg blows up there instead.
        public DungeonTrigger BarrelPlate { get; private set; }
        public GameObject BarrelSentinel { get; private set; }
        public DungeonMover BarrelSentinelGone { get; private set; }
        public int BarrelHits { get; private set; }
        public int BarrelBlasts { get; private set; }
        public int BarrelSmashes { get; private set; }
        public int BarrelsRolled { get; private set; }
        public float BarrelFarthest { get; private set; }
        void RollingBarrels(System.Random rng)
        {
            Vector3 foot = Plan.StairFoot, top = Plan.StairTop, run = top - foot; run.y = 0;
            if (run.sqrMagnitude < 1 || top.y - foot.y < 2) return;
            int count = Mathf.CeilToInt((top.y - foot.y) / 0.18f);
            var tread = transform.Find("West wall stair tread " + Mathf.RoundToInt(count * 0.35f));
            if (tread == null) return;
            Vector3 dir = run.normalized, side = Vector3.Cross(Vector3.up, dir);
            float depth = Plan.LandingDepth;
            var spots = new[] { top + dir * (depth / 2) + side * 1.3f, top + dir * (depth / 2) - side * 1.3f, top + dir * Mathf.Max(0.5f, depth - 0.5f) };
            foreach (var c in spots)
            {
                if (!Clear(c + Vector3.up * 0.5f, new Vector3(0.8f, 0.9f, 0.8f), "Rampart stair landing", "Rampart stair landing pier")) continue;
                var root = new GameObject("Stair head barrel"); root.transform.SetParent(transform, false); BarrelSentinel = root;
                movingGeometry.Add(root.transform);   // 1.0.5 (owner, asked twice): kept out of BatchStone, or its merged copy stayed when the trap hid it
                var before = new HashSet<Transform>(transform.Cast<Transform>());
                Prism("Stair head barrel", c, 0.36f, 12, 0, c.y, c.y + 0.84f, 2, true);
                foreach (float band in new[] { 0.12f, 0.66f }) Prism("Stair head barrel band", c, 0.372f, 12, 0, c.y + band, c.y + band + 0.06f, 4, false);
                foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t) && t != root.transform).ToArray()) t.SetParent(root.transform, true);
                break;
            }
            int kegs = 1 + rng.Next(2); var order = Enumerable.Range(0, 3).OrderBy(i => rng.Next()).ToList();
            var rumble = AudioAt(tread);
            // 0.21.0 (owner playtest 2026-11-16): the upright barrel goes when the rolling starts, as if it were the first one
            // tipped down the stair; saved, so it stays gone.
            var sentinel = BarrelSentinel;
            BarrelSentinelGone = sentinel == null ? null : Session.AddMover("gimmick-rolling-barrels-sentinel", 0, 1, 50f, 0, false, v => sentinel.SetActive(v < 0.5f));
            BarrelPlate = Session.AddTouchplate(tread.gameObject, "gimmick-rolling-barrels", true, () =>
            {
                if (BarrelSentinelGone != null) BarrelSentinelGone.OpenPermanently();
                rumble.PlayOneShot(SoundClips.ActivateGrind);
                DaggerfallUI.AddHUDText("A rumbling comes from the top of the stair!");
                for (int i = 0; i < 3; i++) StartCoroutine(Roll(foot, top, dir, i * 0.55f, order[i] < kegs));
            });
        }
        IEnumerator Roll(Vector3 foot, Vector3 top, Vector3 dir, float delay, bool keg)
        {
            yield return new WaitForSeconds(delay);
            const float r = 0.36f;
            var roller = new GameObject(keg ? "Rolling powder keg" : "Rolling barrel").transform; roller.SetParent(transform, false);
            roller.localRotation = Quaternion.LookRotation(-dir);
            var body = new GameObject("Barrel body").transform; body.SetParent(roller, false);
            var spin = new GameObject("Barrel spin").transform; spin.SetParent(body, false); spin.localRotation = Quaternion.Euler(0, 0, 90);
            var before = new HashSet<Transform>(transform.Cast<Transform>());
            Prism("Rolling barrel staves", Vector3.zero, r, 12, 0, -0.42f, 0.42f, 2, true);
            Disc("Rolling barrel end", Vector3.zero, r, 12, 0, -0.42f, 2, false);
            foreach (float band in new[] { -0.3f, 0.24f }) Prism("Rolling barrel band", Vector3.zero, r + 0.012f, 12, 0, band, band + 0.06f, 4, false);
            if (keg) KegWarning(new Vector3(0, -0.48f, 0));
            foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t) && t != roller).ToArray())
            { t.SetParent(spin, false); foreach (var c in t.GetComponentsInChildren<Collider>()) Destroy(c); }
            BarrelsRolled++; PlayDs("barrel-roll.ogg", roller);
            Vector3 start = top + dir * 0.35f, end = foot - dir * 2.0f;
            float runLength = Vector3.ProjectOnPlane(top - foot, Vector3.up).magnitude;
            float length = Vector3.Distance(new Vector3(start.x, 0, start.z), new Vector3(end.x, 0, end.z));
            float travelled = 0, speed = 1.5f;
            var player = GameManager.Instance.PlayerEntityBehaviour;
            Collider struck = null;
            while (travelled < length && roller != null && struck == null)
            {
                if (Time.deltaTime > 0)
                {
                    speed = Mathf.Min(6f, speed + 5f * Time.deltaTime); travelled += speed * Time.deltaTime;
                    Vector3 flat = start - dir * travelled;
                    float along = Vector3.Dot(flat - foot, dir) / runLength;
                    roller.localPosition = new Vector3(flat.x, Mathf.Lerp(foot.y, top.y, Mathf.Clamp01(along)) + r, flat.z);
                    body.localRotation = Quaternion.Euler(travelled / r * Mathf.Rad2Deg, 0, 0);
                    BarrelFarthest = Mathf.Max(BarrelFarthest, travelled);
                    // Anything reaching up past the barrel's axle just ahead of it (treads, paving and the landing stay below).
                    if (travelled > 0.5f)
                        foreach (var c in Physics.OverlapSphere(roller.position + transform.TransformDirection(-dir) * 0.12f, 0.3f, ~0, QueryTriggerInteraction.Ignore))
                            if (!(c is TerrainCollider) && c.bounds.max.y > roller.position.y - 0.05f && !c.transform.IsChildOf(roller)) { struck = c; break; }
                }
                yield return null;
            }
            if (roller == null) yield break;
            Vector3 at = roller.position;
            roller.gameObject.SetActive(false); Destroy(roller.gameObject, 3);   // gone before the blast, or it would shield its victims
            var actor = struck == null ? null : struck.GetComponentInParent<DaggerfallEntityBehaviour>();
            if (keg)
            {
                BarrelBlasts++;
                var bang = new GameObject("Keg blast sound").transform; bang.SetParent(transform, false); bang.position = at;
                AudioAt(bang).PlayOneShot(SoundClips.SpellImpactFire); Destroy(bang.gameObject, 4);
                DungeonExplosion.Detonate(at, 2.8f, 14);
                StartCoroutine(Flash(at));
                Splinter(at, true);
                yield break;
            }
            BarrelSmashes++;
            if (actor != null && actor == player) { BarrelHits++; Hurt(4, "A barrel slams into you and bursts apart!"); }
            else if (actor != null && actor.Entity != null && actor.Entity.CurrentHealth > 0) actor.Entity.DecreaseHealth(4);
            PlankBreak(at);
            Splinter(at, false);
        }

        // Barrel pieces (owner 2026-11-15): staves and hoops thrown from a smashed barrel, or faster scorched shrapnel from a blown
        // powder keg. Loose physics pieces that cannot push the player; they are cleared after a few seconds.
        Material scorchedWood;
        void Splinter(Vector3 worldAt, bool keg)
        {
            if (keg && scorchedWood == null) { scorchedWood = new Material(Surface(2)) { color = new Color(0.3f, 0.26f, 0.22f) }; owned.Add(scorchedWood); }
            var controller = GameManager.Instance.PlayerController;
            int pieces = keg ? 14 : 9;
            for (int i = 0; i < pieces; i++)
            {
                bool hoop = i % 5 == 4;
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = keg ? "Keg shrapnel" : "Barrel stave";
                go.transform.SetParent(transform, false);
                go.transform.localScale = hoop ? new Vector3(0.34f, 0.03f, 0.05f) : new Vector3(0.09f, keg ? Random.Range(0.12f, 0.4f) : Random.Range(0.45f, 0.7f), 0.025f);
                go.transform.SetPositionAndRotation(worldAt + Random.insideUnitSphere * 0.3f, Random.rotation);
                go.GetComponent<Renderer>().sharedMaterial = hoop ? Surface(4) : keg ? scorchedWood : Surface(2);
                var collider = go.GetComponent<Collider>();
                if (controller != null) Physics.IgnoreCollision(collider, controller);
                var piece = go.AddComponent<Rigidbody>(); piece.mass = 0.4f;
                if (keg) piece.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
                Vector3 throwDir = Random.onUnitSphere; throwDir.y = Mathf.Abs(throwDir.y) + 0.35f;
                piece.velocity = throwDir.normalized * (keg ? Random.Range(6f, 11f) : Random.Range(1.5f, 3.5f));
                piece.angularVelocity = Random.insideUnitSphere * 12;
                Destroy(go, keg ? 6f : 10f);
            }
        }

        // --- Rotten floorboards ---------------------------------------------------------------------------------------------
        // A patch of the first storey's planking is left out of the deck (PlanRottenFloor, before the keep is built) and filled
        // with darker rotten boards that give way 0.4 s after they are trodden on, dropping the walker to the hall below.
        Rect rottenHole; float rottenY = float.NaN;
        public DungeonCollapse RottenFloorCollapse { get; private set; }
        public GameObject RottenPatch { get; private set; }
        void PlanRottenFloor(float east, float south, float north, float openingLeft)
        {
            if (!Has(FortDeck.RottenFloor)) return;
            var rng = new System.Random(unchecked((int)(FortDeck.Mix("rotten", LocationId) & 0x7fffffff)));
            // Clear of the cages along the east wall (east - 3.1 .. east) and of the stair opening.
            float x0 = openingLeft + 1.2f, x1 = east - 3.6f - 1.8f, z0 = south + 1.0f, z1 = north - 1.0f - 1.8f;
            if (x1 <= x0 || z1 <= z0) return;
            float x = x0 + (float)rng.NextDouble() * (x1 - x0), z = z0 + (float)rng.NextDouble() * (z1 - z0);
            rottenHole = new Rect(x, z, 1.8f, 1.8f); rottenY = KeepLevel(1);
        }
        // Deck pieces around the hole (FortRooms.Deck): the hole is cut out of whichever deck holds it.
        bool DeckAroundHole(string name, float left, float right, float south, float north, float top, int surface)
        {
            if (float.IsNaN(rottenY) || Mathf.Abs(top - rottenY) > 0.01f) return false;
            var h = rottenHole;
            if (h.xMin < left || h.xMax > right || h.yMin < south || h.yMax > north) return false;
            System.Action<float, float, float, float> piece = (l, r, s, n) =>
            { if (r - l > 0.01f && n - s > 0.01f) Box(name, new Vector3((l + r) / 2, top - 0.2f, (s + n) / 2), new Vector3(r - l, 0.4f, n - s), surface); };
            piece(left, right, south, h.yMin); piece(left, right, h.yMax, north);
            piece(left, h.xMin, h.yMin, h.yMax); piece(h.xMax, right, h.yMin, h.yMax);
            var root = MovingPart("Rotten floorboards", new Vector3(h.center.x, top, h.center.y));
            for (int i = 0; i < 5; i++)
                Box("Rotten floorboard", new Vector3((i + 0.5f) * 1.8f / 5 - 0.9f, -0.1f - (i % 2) * 0.012f, 0), new Vector3(1.8f / 5 - 0.02f, 0.2f, 1.8f), 2, root)
                    .GetComponent<Renderer>().sharedMaterial = Rotten();
            RottenPatch = root.gameObject;
            rottenY = float.NaN;   // one hole
            return true;
        }
        void ArmRottenFloor()
        {
            if (RottenPatch == null) return;
            var root = RottenPatch.transform;
            var creak = AudioAt(root);
            Session.AddTouchplate(RottenPatch, "gimmick-rotten-floor-creak", true, () => PlayDs("rope-creak.ogg", root.position, 0.8f));
            RottenFloorCollapse = Session.AddCollapsingFloor("gimmick-rotten-floor", RottenPatch, 0.4f);
            RottenFloorCollapse.Collapsing += () =>
            {
                creak.PlayOneShot(SoundClips.FallHard); PlankBreak(root.position);
                DaggerfallUI.AddHUDText("The rotten boards splinter beneath you!");
            };
        }
    }
}
