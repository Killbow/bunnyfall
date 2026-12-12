using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Utility;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // Forts 200 (owner 2026-11-18; placement/forts200_2026-11-18/PLAN.md, tools/prepare-forts-200.py): 115 new forts.
    //   City forts   "<City> Fort" town forts beside the regional seats and large cities (IDs 51521-51590): gate guards, market stalls, folk.
    //   OrcHold      Skyrim orc stronghold: log palisade, the longhouse (an upturned-hull roof over the keep, tusk door frame; no skulls),
    //                fire pit and benches, offering slab, practice dummies, archery target, forge dome, hide-roofed huts; the mine below.
    //   Daedric      Morrowind Daedric ruin: horned spires on the corner towers, crescent horn arches, a stepped altar dais, broken pillars.
    //   Beasts       abandoned fort held by animals: nests of rubble and gnawed bones.
    //   Battle       border fort: its own region's soldiers hold the keep, a rival region's squad has broken in (siege barricades).
    //   Invaded      town taken by a bandit band and its commander; the garrison fights back, and the town's noble rewards the commander's death.
    // Geometry is built from primitives and the game's own textures like the other fort scenarios; first pass for the owner's review
    // (placement/forts200_2026-11-18/review/).
    public partial class FortLevel
    {
        public const int FirstCityFortId = 51521, LastCityFortId = 51924;
        public bool CityFort { get { return LocationId >= FirstCityFortId && LocationId <= LastCityFortId; } }
        // New town forts post gate guards; an invaded town's gate is the raiders'.
        bool PostsGateGuards { get { return Plan.Town && (LocationId >= FirstBatch2Id || CityFort) && Plan.Scenario != "Invaded"; } }
        public readonly List<GameObject> Batch200Pieces = new List<GameObject>();
        public int OrcYardProps { get; private set; }
        public int BeastNestCount { get; private set; }

        // 0.25.0 (owner): city forts fly their region's banner (Dungeon Systems region_<name>_banner); regions without art (Ephesus, Kairou,
        // Kozanset, Myrkwasa, Pothago, Santaki, Wrothgarian Mountains) keep DET's generic cloth banners. Wayrest's also fly the Wayrest flag.
        internal static string CityBanner(string region) { return FortConquest.Banner(region); }
        // 0.26.0: every region with a banner has a flag (tools/make-region-flags.py; Wayrest's own is hand-made).
        internal static string CityFlag(string region)
        {
            if (region == "Wayrest") return "wayrest_flag";
            string art = "region_" + new string(region.Split(' ')[0].ToLowerInvariant().Where(char.IsLetter).ToArray()) + "_flag";
            return DungeonArt.Texture(art) != null ? art : null;
        }
        void CityFlags(string art)
        {
            var gate = MainGate; Vector3 gc = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 outward = Arrival - Courtyard; outward.y = 0; outward.Normalize(); Vector3 along = Vector3.Cross(Vector3.up, outward);
            float half = (Mathf.Abs(outward.x) > 0.5f ? gate.Width : gate.Depth) * S / 2;
            foreach (float s in new[] { -1f, 1f })
            {
                Vector3 foot = gc + outward * (half + 2.6f) + along * (s * 4.4f);
                Box("City flagstaff", foot + Vector3.up * 2.9f, new Vector3(0.11f, 5.8f, 0.11f), 2).GetComponent<Collider>().enabled = false;
                var flag = DungeonArt.Flag("City flag", transform, art, foot + Vector3.up * 5.75f, 2.05f);
                if (flag != null) WayrestFlags.Add(flag);
            }
        }
        void BuildBatch200(System.Random rng)
        {
            if (CityFort && CityFlag(RegionName) != null) CityFlags(CityFlag(RegionName));
            switch (Plan.Scenario)
            {
                case "OrcHold": OrcCourt(rng); OrcYard(rng); break;   // 1.0.5: palisade and longhouse are FortOrcHold.cs
                case "Daedric": DaedricCourt(rng); break;   // 1.0.5: the ruin itself is FortDaedric.cs
                case "Beasts": BeastNests(rng); break;
                case "Battle": BattleBarricades(rng); break;
                case "Invaded": InvaderSpots(rng); break;
            }
            Physics.SyncTransforms();
        }

        Material Tinted(int surface, Color color) { var m = new Material(Surface(surface)) { color = color }; owned.Add(m); return m; }
        // 0.26.0 (owner): the tusks read as bone, not tinted wood: plain ivory, no texture grain.
        Material Ivory() { var m = Tinted(0, new Color(0.93f, 0.88f, 0.74f)); m.mainTexture = Texture2D.whiteTexture; return m; }
        GameObject Piece(string name, Vector3 c, Vector3 size, int surface, Quaternion rotation, bool solid, Material material = null, Transform parent = null)
        {
            var go = Box(name, c, size, surface, parent, rotation);
            if (!solid) go.GetComponent<Collider>().enabled = false;
            if (material != null) go.GetComponent<Renderer>().sharedMaterial = material;
            Batch200Pieces.Add(go);
            return go;
        }
        // A curved member from `a` through `segments` steps of `step` (each step turned by `bend`), as the orc throne's tusks.
        void Curve(string name, Vector3 a, Vector3 step, Quaternion bend, int segments, float thick, float taper, Material material, Transform parent = null)
        {
            for (int i = 0; i < segments; i++)
            {
                Vector3 b = a + step; float t = Mathf.Max(0.05f, thick - i * taper);
                Piece(name, (a + b) / 2, new Vector3(t, t, step.magnitude + t * 0.6f), 2, Quaternion.LookRotation(step), false, material, parent);
                a = b; step = bend * step;
            }
        }
        // A free court spot (off paths, nothing in the way), at least `margin` in from the plan's edge.
        bool CourtSpot(System.Random rng, Vector3 room, float margin, out Vector3 at, System.Func<Vector3, bool> ok = null, bool offPaths = true)
        {
            for (int tries = 0; tries < 140; tries++)
            {
                var q = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - margin), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - margin));
                if (ok != null && !ok(q)) continue;
                if (offPaths && Plan.Paths.Any(p => DistanceToSegment(q, p.Start, p.End) < Mathf.Max(room.x, room.z) / 2 + 1.2f)) continue;
                if (Vector3.Distance(q, Courtyard) < 4) continue;
                if (InKeepApron(q, Mathf.Max(room.x, room.z) / 2) || BeforeTowerDoor(q, Mathf.Max(room.x, room.z) / 2)) continue;   // 1.0.5 (owner): the keep's front stays open
                if (!Clear(q + Vector3.up * (room.y / 2 + 0.15f), room)) continue;
                at = q; return true;
            }
            at = Vector3.zero; return false;
        }
        FortBuilding KeepBuilding { get { return Plan.Buildings.First(b => b.Kind == 38); } }

        // --- Orc stronghold ----------------------------------------------------------------------------------------------------
        public GameObject Longhouse { get; private set; }   // FortOrcHold.cs builds it (1.0.5)

        // The stronghold's yard (Dushnikh Yal, Largashbur): fire pit and log benches, the offering slab, dummies, a target, the forge dome
        // and open huts under hide roofs.
        void OrcYard(System.Random rng)
        {
            Material log = Tinted(2, new Color(0.45f, 0.35f, 0.27f)), hide = DungeonArt.Material(DungeonArt.Burlap()), dark = Tinted(0, new Color(0.55f, 0.53f, 0.5f));
            owned.Add(hide); hide.color = new Color(0.72f, 0.58f, 0.44f);
            Vector3 c;
            if (OrcBonfire == null && CourtSpot(rng, new Vector3(6.2f, 1.2f, 6.2f), 7, out c))   // 1.0.5: the bonfire takes its place
            {
                var ring = Prism("Orc fire pit", c, 0.95f, 10, 0, 0, 0.35f, 0, true); ring.GetComponent<Renderer>().sharedMaterial = dark; Batch200Pieces.Add(ring);
                PlaceFlat("Orc fire pit flames", 210, 2, c + Vector3.up * 0.3f, transform);
                for (int k = 0; k < 3; k++)
                {
                    float a = k * 120 + rng.Next(30); Vector3 seat = Around(c, 2.4f, a, 0.25f);
                    Piece("Orc log bench", seat, new Vector3(2.2f, 0.45f, 0.5f), 2, Quaternion.Euler(0, -a, 0), true, log);
                }
                OrcYardProps++;
            }
            Physics.SyncTransforms();
            if (CourtSpot(rng, new Vector3(3.4f, 1.8f, 2.6f), 6, out c))
            {
                float yaw = rng.Next(4) * 90;
                foreach (float s in new[] { -1f, 1f }) Piece("Orc offering stone", c + Quaternion.Euler(0, yaw, 0) * new Vector3(s * 0.8f, 0.35f, 0), new Vector3(0.6f, 0.7f, 0.9f), 0, Quaternion.Euler(0, yaw, 0), true, dark);
                Piece("Orc offering slab", c + Vector3.up * 0.82f, new Vector3(2.6f, 0.24f, 1.3f), 0, Quaternion.Euler(0, yaw + 3, 0), true, dark);
                PlaceFlat("Orc offering", 211, 14, c + Vector3.up * 0.94f, transform);
                OrcYardProps++;
            }
            Physics.SyncTransforms();
            for (int k = 0; k < 2; k++)
                if (CourtSpot(rng, new Vector3(1.6f, 2.2f, 1.6f), 6, out c))
                {
                    float yaw = rng.Next(360);
                    Piece("Orc practice dummy post", c + Vector3.up * 0.95f, new Vector3(0.18f, 1.9f, 0.18f), 2, Quaternion.Euler(0, yaw, 0), true, log);
                    Piece("Orc practice dummy arms", c + Vector3.up * 1.45f, new Vector3(1.2f, 0.14f, 0.14f), 2, Quaternion.Euler(0, yaw, 0), false, log);
                    Piece("Orc practice dummy body", c + Vector3.up * 1.15f, new Vector3(0.55f, 0.8f, 0.36f), 2, Quaternion.Euler(0, yaw, 0), false, hide);
                    Piece("Orc practice dummy head", c + Vector3.up * 1.8f, new Vector3(0.34f, 0.34f, 0.32f), 2, Quaternion.Euler(0, yaw, 0), false, hide);
                    OrcYardProps++; Physics.SyncTransforms();
                }
            if (CourtSpot(rng, new Vector3(1.8f, 2.0f, 1.4f), 6, out c))
            {
                var turn = Quaternion.Euler(0, rng.Next(360), 0);
                foreach (float s in new[] { -1f, 1f }) Piece("Orc archery target leg", c + turn * new Vector3(s * 0.45f, 0.75f, 0.25f), new Vector3(0.12f, 1.6f, 0.12f), 2, turn * Quaternion.Euler(-12, 0, 0), true, log);
                Piece("Orc archery target", c + turn * new Vector3(0, 1.15f, 0.05f), new Vector3(1.25f, 1.25f, 0.22f), 2, turn * Quaternion.Euler(-12, 0, 0), true, hide);
                Piece("Orc archery target mark", c + turn * new Vector3(0, 1.15f, -0.08f), new Vector3(0.36f, 0.36f, 0.04f), 2, turn * Quaternion.Euler(-12, 0, 0), false, Tinted(2, new Color(0.55f, 0.12f, 0.08f)));
                OrcYardProps++;
            }
            Physics.SyncTransforms();
            if (CourtSpot(rng, new Vector3(4.2f, 3.4f, 4.2f), 7, out c))
            {
                var dome = Prism("Orc forge dome", c, 1.7f, 12, 0, 0, 1.1f, 0, false, 0, 1.55f); dome.GetComponent<Renderer>().sharedMaterial = dark;
                var cap = Prism("Orc forge dome", c, 1.55f, 12, 0, 1.1f, 2.3f, 0, true, 0, 0.55f); cap.GetComponent<Renderer>().sharedMaterial = dark;
                Batch200Pieces.Add(dome); Batch200Pieces.Add(cap);
                Piece("Orc forge flue", c + Vector3.up * 2.75f, new Vector3(0.5f, 1.0f, 0.5f), 0, Quaternion.identity, false, dark);
                Piece("Orc forge mouth", c + new Vector3(0, 0.55f, -1.66f), new Vector3(0.8f, 0.8f, 0.08f), 6, Quaternion.identity, false);
                PlaceFlat("Orc forge glow", 210, 2, c + new Vector3(0, 0.1f, -2.3f), transform);
                OrcYardProps++;
            }
            Physics.SyncTransforms();
            for (int k = 0; k < 3; k++)
                if (CourtSpot(rng, new Vector3(3.8f, 3.0f, 3.2f), 7, out c))
                {
                    var turn = Quaternion.Euler(0, rng.Next(4) * 90, 0);
                    foreach (float sx in new[] { -1f, 1f })
                        foreach (float sz in new[] { -1f, 1f })   // thick curved posts leaning in
                            Piece("Orc hut post", c + turn * new Vector3(sx * 1.55f, 1.25f, sz * 1.2f), new Vector3(0.3f, 2.6f, 0.3f), 2, turn * Quaternion.Euler(sz * -6, 0, sx * 7), true, log);
                    foreach (float sx in new[] { -1f, 1f })   // a scalloped hide roof in two curved runs each side
                    {
                        Piece("Orc hut hide roof", c + turn * new Vector3(sx * 0.55f, 2.95f, 0), new Vector3(1.3f, 0.1f, 3.4f), 2, turn * Quaternion.Euler(0, 0, -sx * 14), false, hide);
                        Piece("Orc hut hide roof", c + turn * new Vector3(sx * 1.5f, 2.55f, 0), new Vector3(1.0f, 0.1f, 3.3f), 2, turn * Quaternion.Euler(0, 0, -sx * 38), false, hide);
                    }
                    OrcYardProps++; Physics.SyncTransforms();
                }
        }

        // --- Beasts --------------------------------------------------------------------------------------------------------------
        void BeastNests(System.Random rng)
        {
            Vector3 at;
            for (int k = 0; k < 5; k++)
                if (CourtSpot(rng, new Vector3(3.0f, 0.9f, 3.0f), 5, out at))
                {
                    for (int i = 0; i < 7; i++)
                    {
                        float a = i * 360f / 7 + rng.Next(20), size = 0.35f + (float)rng.NextDouble() * 0.3f;
                        Piece("Beast nest rubble", Around(at, 1.15f, a, size * 0.35f), new Vector3(size * 1.4f, size * 0.8f, size), 8, Quaternion.Euler(rng.Next(15), -a, rng.Next(15)), false);
                    }
                    PlaceFlat("Beast nest bones", 206, 8, at + Vector3.up * 0.05f, transform);
                    BeastNestCount++; Physics.SyncTransforms();
                }
        }

        // --- Border battle: barricades the rival squad threw up in the court -----------------------------------------------------
        void BattleBarricades(System.Random rng)
        {
            Vector3 at;
            for (int k = 0; k < 4; k++)
                if (CourtSpot(rng, new Vector3(3.6f, 1.6f, 1.6f), 6, out at))
                {
                    var turn = Quaternion.Euler(0, rng.Next(180), 0);
                    Piece("Battle barricade beam", at + Vector3.up * 0.6f, new Vector3(3.2f, 0.3f, 0.3f), 2, turn, true);
                    for (int i = -1; i <= 1; i++)
                        foreach (float s in new[] { -1f, 1f })
                            Piece("Battle barricade stake", at + turn * new Vector3(i * 1.2f, 0.6f, 0), new Vector3(0.14f, 0.14f, 1.9f), 2, turn * Quaternion.Euler(s * 35, 0, 0), false);
                    Physics.SyncTransforms();
                }
        }

        // RMB Resource Pack dressing named by the plan (FortRmb.cs). "Bridge" (0.26.0): a timber bridge along the moat causeway to the gate.
        static readonly uint[] RmbHills = { 52001, 52002, 52003 }, RmbDomes = { 53182, 53183, 53186, 53187 }, RmbArches = { 53094 };
        void RmbByPlan(System.Random rng)
        {
            var parts = new HashSet<string>(Plan.Rmb.Split(','));
            if (parts.Contains("Bridge") && MoatCells > 0 && Bridge == null) TimberBridge("Moat bridge", false);
            if (parts.Contains("Boulders")) RmbScatter(rng, RmbBoulders, Plan.Town ? 4 : 7, new Vector3(5, 2.6f, 5), true);
            if (parts.Contains("FlatRocks")) { RmbScatter(rng, RmbFlatRocks, 3, new Vector3(3, 1, 3), false); RmbScatter(rng, RmbFlatRocks, 3, new Vector3(3, 1, 3), true); }
            if (parts.Contains("Stalls")) RmbScatter(rng, RmbStalls, CityFort ? 4 : 3, new Vector3(3.2f, 3.6f, 4.2f), false);
            if (parts.Contains("Folk")) RmbTownsfolk(rng, CityFort ? 4 : 3);
            if (parts.Contains("Domes")) RmbScatter(rng, RmbDomes, 2, new Vector3(9.8f, 9, 9.8f), true);
            if (parts.Contains("Arches")) RmbScatter(rng, RmbArches, 1, new Vector3(14.5f, 8.5f, 4.6f), true, 0.5f);
            if (parts.Contains("Hills")) RmbScatter(rng, RmbHills, 3, new Vector3(22, 5, 22), true);
        }

        // --- Actors (Populate) ------------------------------------------------------------------------------------------------------
        public readonly List<GameObject> BattleHome = new List<GameObject>(), BattleRivals = new List<GameObject>(), Invaders = new List<GameObject>();
        public GameObject InvasionCommander { get; private set; }
        void LinkBatch200(FortPopulation state)
        {
            if (Plan.Scenario == "Battle") LinkBattle(state);
            if (Plan.Scenario == "Invaded") LinkInvasion(state);
        }

        // The keep's own region holds it (Forts soldiers on the player's side: DFU lets its allies attack hostile enemies, and those strike
        // back, while plain enemies never fight each other with "enemy infighting" off); the rival region's squad has broken in.
        void LinkBattle(FortPopulation state)
        {
            if (Plan.BattleRegions == null || Plan.BattleRegions.Length < 2) return;
            int home = FortSoldierRegistry.ForRegion(Plan.BattleRegions[0]), rival = FortSoldierRegistry.ForRegion(Plan.BattleRegions[1]);
            GameObjectHelper.EnemyDict[home] = FortSoldierRegistry.Register(home);
            GameObjectHelper.EnemyDict[rival] = FortSoldierRegistry.Register(rival);
            var keep = KeepBuilding;
            Vector3 front = Cell(keep.X + keep.Width / 2f, 0, keep.Z) + Vector3.back * 3.5f;   // before the keep door
            Vector3 toGate = Courtyard - front; toGate.y = 0; Vector3 side = Vector3.Cross(Vector3.up, toGate.normalized);
            if (state.BattleHome == null)
            {
                var rng = new System.Random(LocationId * 13 + 5);
                state.BattleHome = new ulong[5];
                for (int i = 0; i < 5; i++)
                {
                    Vector3 local = Free(front + side * ((i - 2) * 2.0f), rng);
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(home), (MobileTypes)home, local + Vector3.up, MobileGender.Male, transform, MobileReactions.Passive);
                    go.GetComponent<DaggerfallEnemy>().LoadID = state.BattleHome[i] = DaggerfallUnity.NextUID;
                    Attach(go, transform.TransformPoint(local)); go.GetComponent<FortSoldier>().SetTeam(MobileTeams.PlayerAlly); BattleHome.Add(go);
                }
                Vector3 breach = front + toGate.normalized * Mathf.Min(7, toGate.magnitude * 0.6f);   // the rivals' line, within the defenders' reach
                int bow = FortSoldierRegistry.ArcherFor(rival);   // 1.0.7 (owner): the attacking squad brings an archer
                if (bow != 0) GameObjectHelper.EnemyDict[bow] = FortSoldierRegistry.Register(bow);
                for (int i = 0; i < 5; i++)
                {
                    Vector3 local = Free(breach + side * ((i - 2) * 2.2f), rng);
                    int member = FortSoldierRegistry.BandKind(rival, i);
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(member), (MobileTypes)member, local + Vector3.up, MobileGender.Male, transform, MobileReactions.Hostile);
                    go.GetComponent<DaggerfallEnemy>().LoadID = DaggerfallUnity.NextUID;
                    go.GetComponent<DaggerfallEntityBehaviour>().Entity.Team = MobileTeams.PlayerEnemy;   // not the watch: the defenders' foes
                    BattleRivals.Add(go);
                }
                gameObject.AddComponent<FortBattle>().Init(BattleHome, BattleRivals);
                return;
            }
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            for (int i = 0; i < state.BattleHome.Length; i++)
            {
                var e = live.FirstOrDefault(x => x.LoadID == state.BattleHome[i]);
                if (e == null) continue;
                if (e.GetComponent<FortSoldier>() == null) { Attach(e.gameObject, e.transform.position); e.GetComponent<FortSoldier>().SetTeam(MobileTeams.PlayerAlly); }
                BattleHome.Add(e.gameObject);
            }
            int rivalBow = FortSoldierRegistry.ArcherFor(rival);
            if (rivalBow != 0) GameObjectHelper.EnemyDict[rivalBow] = FortSoldierRegistry.Register(rivalBow);
            BattleRivals.AddRange(live.Where(x => x.MobileUnit != null && (x.MobileUnit.Enemy.ID == rival || rivalBow != 0 && x.MobileUnit.Enemy.ID == rivalBow) && !state.BattleHome.Contains(x.LoadID)).Select(x => x.gameObject));
            if (GetComponent<FortBattle>() == null) gameObject.AddComponent<FortBattle>().Init(BattleHome, BattleRivals);
        }
        Vector3 Free(Vector3 local, System.Random rng)
        {
            for (int tries = 0; tries < 12; tries++)
            {
                Vector3 p = local + (tries == 0 ? Vector3.zero : new Vector3((float)rng.NextDouble() * 4 - 2, 0, (float)rng.NextDouble() * 4 - 2));
                if (Clear(p + Vector3.up * 1.0f, new Vector3(0.9f, 1.6f, 0.9f))) return p;
            }
            return local;
        }

        // Raiders' posts, found while the court is built (with the yard props), people may stand on the streets; the first is the commander's.
        readonly List<Vector3> invaderSpots = new List<Vector3>();
        void InvaderSpots(System.Random rng)
        {
            Vector3 at;
            for (int i = 0; i <= InvaderBand.Length; i++)
                if (CourtSpot(rng, new Vector3(1.0f, 1.8f, 1.0f), 6, out at, p => invaderSpots.All(q => Vector3.Distance(p, q) > 2.5f), false)) invaderSpots.Add(at);
        }
        // A bandit band holds the town; its commander (a bandit leader's look, stronger still) is the noble's bounty.
        static readonly MobileTypes[] InvaderBand = { MobileTypes.Rogue, MobileTypes.Barbarian, MobileTypes.Thief, MobileTypes.Archer, MobileTypes.Rogue, MobileTypes.Barbarian, MobileTypes.Burglar };
        void LinkInvasion(FortPopulation state)
        {
            var look = FortLeaders.For(LocationId + 977, false, !string.IsNullOrEmpty(Plan.DesertPalette));
            GameObjectHelper.EnemyDict[look.Id] = FortSoldierRegistry.Register(look.Id);
            GameObject go = null;
            if (state.Commander == 0)
            {
                for (int i = 0; i < InvaderBand.Length && i + 1 < invaderSpots.Count; i++)
                {
                    var raider = GameObjectHelper.CreateEnemy(name + " raider", InvaderBand[i], invaderSpots[i + 1] + Vector3.up, parent: transform);
                    raider.GetComponent<DaggerfallEnemy>().LoadID = DaggerfallUnity.NextUID; Invaders.Add(raider);
                }
                Vector3 at = invaderSpots.Count > 0 ? invaderSpots[0] : Vector3.Lerp(Courtyard, Vector3.zero, 0.6f);
                go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(look.Id), (MobileTypes)look.Id, at + Vector3.up, look.Female ? MobileGender.Female : MobileGender.Male, transform);
                go.GetComponent<DaggerfallEnemy>().LoadID = state.Commander = DaggerfallUnity.NextUID;
                FortLeaders.Empower(go, look);
                var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity;
                entity.MaxHealth = Mathf.RoundToInt(entity.MaxHealth * 1.6f); entity.CurrentHealth = entity.MaxHealth;   // stronger than a fort's lord
            }
            else if (!state.CommanderSlain)
            {
                var e = GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(x => x.LoadID == state.Commander);
                if (e == null) return;
                go = e.gameObject; FortLeaders.Empower(go, look, false);
            }
            foreach (var raider in GetComponentsInChildren<DaggerfallEntityBehaviour>(true).Where(e => e.name.StartsWith(name + " raider", System.StringComparison.Ordinal)))
                if (raider.Entity != null) raider.Entity.Team = MobileTeams.Criminals;
            if (go == null || state.CommanderSlain) return;
            InvasionCommander = go;
            string title = FortLeaders.NameFor(LocationId + 977, look), fort = name;
            go.name = title; go.AddComponent<FortLeader>().Title = title + ", commander of the raiders";
            var body = (EnemyEntity)go.GetComponent<DaggerfallEntityBehaviour>().Entity;
            body.Team = MobileTeams.Criminals;
            body.OnDeath += dead =>
            {
                if (state.CommanderSlain) return;
                state.CommanderSlain = true;
                FortLeaders.Loot(body);
                DaggerfallUI.AddHUDText(string.Format("{0} is dead. The raiders holding {1} have lost their commander.", title, fort), 5);
                GameManager.Instance.PlayerEntity.Notebook.AddNote(string.Format("I killed {0}, who led the raiders that took {1}. The town's noble should hear of it.", title, fort));
            };
        }

        // FortNoble.Activate: the invaded town's noble pays once for the commander's death.
        internal static bool TryInvasionReward(FortNoble noble)
        {
            var fort = noble.Fort;
            if (fort == null || fort.Plan.Scenario != "Invaded") return false;
            var state = fort.Host.Population(fort.LocationId);
            if (!state.CommanderSlain || state.InvasionRewarded) return false;
            state.InvasionRewarded = true;
            var player = GameManager.Instance.PlayerEntity; int level = Mathf.Max(1, player.Level), gold = 300 + 80 * level;
            player.GoldPieces += gold;
            player.Items.AddItem(ItemBuilder.CreateRandomMagicItem(level, player.Gender, player.Race));
            int region = GameManager.Instance.PlayerGPS.CurrentRegionIndex;
            if (region >= 0 && region < player.RegionData.Length) player.RegionData[region].LegalRep = (short)Mathf.Min(100, player.RegionData[region].LegalRep + 5);
            DaggerfallUI.MessageBox(string.Format("{0}: \"You cut down the brute who took {1}. The town is ours again, and it will not forget it. Take this, with our thanks.\" ({2} gold and an enchanted item.)",
                noble.Title, fort.name, gold), true);
            player.Notebook.AddNote(string.Format("{0} rewarded me for freeing {1}.", noble.Title, fort.name));
            return true;
        }
    }

    // Forts 200 border battles: DFU enemies only fight other enemies with "enemy infighting" on, so each side is pointed at the other's
    // nearest living member (as FortSoldier.Engage points a soldier at a monster) whenever it has no living foe in its sights.
    public class FortBattle : MonoBehaviour
    {
        List<GameObject> home, rivals; float next;
        public void Init(List<GameObject> home, List<GameObject> rivals) { this.home = home; this.rivals = rivals; }
        void Update()
        {
            if (home == null || Time.time < next || GameManager.Instance.DisableAI) return;
            next = Time.time + 0.5f;
            Point(home, rivals); Point(rivals, home);
        }
        static bool Alive(GameObject g) { if (g == null) return false; var b = g.GetComponent<DaggerfallEntityBehaviour>(); return b != null && b.Entity != null && b.Entity.CurrentHealth > 0; }
        static void Point(List<GameObject> side, List<GameObject> foes)
        {
            foreach (var g in side.Where(Alive))
            {
                var senses = g.GetComponent<EnemySenses>(); var motor = g.GetComponent<EnemyMotor>();
                if (senses == null || motor == null) continue;
                var current = senses.Target;
                if (current != null && current.Entity != null && current.Entity.CurrentHealth > 0 && foes.Any(f => f == current.gameObject)) continue;
                if (current != null && current == GameManager.Instance.PlayerEntityBehaviour) continue;   // 1.0.2: already fighting the player
                var foe = foes.Where(Alive).OrderBy(f => Vector3.Distance(f.transform.position, g.transform.position)).FirstOrDefault();
                if (foe == null || Vector3.Distance(foe.transform.position, g.transform.position) > 30) continue;
                var target = foe.GetComponent<DaggerfallEntityBehaviour>();
                senses.Target = target; senses.SecondaryTarget = target;
                senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = foe.transform.position;
                motor.GiveUpTimer = 200;
            }
        }
    }
}
