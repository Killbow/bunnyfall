using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;

namespace FortsOfDaggerfall
{
    // The four special forts of 0.8.0 (FortPlan.Special; tools/prepare-special-forts.py):
    //  Bodius        - a slaver warlord's moated castle: timber bridge and island, yard cages and a large prisoners' pen,
    //                  the warlord's hall with a canopied bed and his (willing) companions.
    //  MagesRetreat  - a Mages Guild retreat around a great round donjon (KeepStyle "RoundDonjon").
    //  Civita        - a hill town on a sheer mesa: carved valley, rock cliffs, a long bridge to its west gate, a bell tower.
    //  Rochemont     - enterable drum towers and a four-storey keep (TowerStyle "HollowCorners"; no extra build here).
    public partial class FortLevel
    {
        public const int CliffSurface = 10;
        public readonly List<Transform> Cages = new List<Transform>();
        public readonly List<GameObject> Companions = new List<GameObject>(), ExtraTalkers = new List<GameObject>();
        public Transform Bridge { get; private set; }
        public float MesaRadius { get; private set; }

        void BuildSpecial()
        {
            if (Plan.Special == "Bodius") { BodiusBridge(); BodiusBuildings(); BodiusCages(); BodiusPalisade(); BuildWatergate(); }
            if (Plan.Special == "Civita") BuildCivita();
            if (Plan.Special == "Divia") BuildDivia();
            if (Plan.Special == "Rosencourt") BuildRosencourt();
            BuildScenario();   // 0.20.0 (FortHammerfell2.cs)
            BuildRmbDecor();   // 0.21.0 (FortRmb.cs): RMB Resource Pack decor
        }

        // --- Bodius ---------------------------------------------------------------------------------------------------
        FortBuilding MainGate { get { return Plan.Buildings.Single(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep); } }
        // A timber bridge on the dry causeway from the gate across the moat, with a stone island half way (as at Bodiam).
        void BodiusBridge() { TimberBridge("Bodius bridge", true); }
        // 0.26.0: the same bridge without the island for a moated plan's "Bridge" dressing (FortRmb.cs).
        void TimberBridge(string label, bool island)
        {
            var gate = MainGate; Vector3 c = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 dir = Arrival - Courtyard; dir.y = 0; dir.Normalize();
            bool alongX = Mathf.Abs(dir.x) > 0.5f; float half = (alongX ? gate.Width : gate.Depth) * S / 2;
            Vector3 mouth = c + dir * half;
            float length = (alongX ? HalfX - Mathf.Abs(mouth.x) : HalfZ - Mathf.Abs(mouth.z)) + 2;
            Bridge = new GameObject(label).transform; Bridge.SetParent(transform, false);
            var turn = Quaternion.LookRotation(dir);
            float islandAt = length * 0.55f;
            if (island) Box(label + " island", mouth + dir * islandAt + Vector3.up * 0.2f, new Vector3(6.2f, 0.5f, 6.2f), 1, Bridge, turn);
            var spans = island ? new[] { new[] { 0.3f, islandAt - 3.1f }, new[] { islandAt + 3.1f, length } } : new[] { new[] { 0.3f, length } };
            foreach (var span in spans)
            {
                float from = span[0], to = span[1], run = to - from; Vector3 mid = mouth + dir * ((from + to) / 2);
                Box(label + " deck", mid + Vector3.up * 0.32f, new Vector3(3.2f, 0.16f, run), 2, Bridge, turn);
                foreach (float side in new[] { -1f, 1f })
                {
                    Vector3 rail = mid + turn * Vector3.right * (side * 1.55f);
                    Box(label + " rail", rail + Vector3.up * 1.25f, new Vector3(0.12f, 0.12f, run), 2, Bridge, turn).GetComponent<Collider>().enabled = false;
                    Box(label + " guard", rail + Vector3.up * 0.85f, new Vector3(0.1f, 1.0f, run), 2, Bridge, turn).GetComponent<Renderer>().enabled = false;
                    for (float t = from; t <= to + 0.01f; t += 2.4f)
                        Box(label + " post", mouth + dir * t + turn * Vector3.right * (side * 1.55f) + Vector3.up * 0.55f, new Vector3(0.16f, 1.4f, 0.16f), 2, Bridge, turn);
                }
            }
        }
        // Free yard ground: inside the curtain, off the paving, stair and floors, clear of every built thing by `clear` metres.
        List<Vector3> YardSpots(float clear, float spacing)
        {
            var wallCells = Enumerable.Range(0, Plan.Cells.Length).Where(i => Plan.Cells[i] >= 10 && Plan.Cells[i] <= 13).ToList();
            if (wallCells.Count == 0) wallCells = new List<int> { 0, Plan.Cells.Length - 1 };   // 0.26.0: an authored yard; its buildings still block (renderers)
            float x0 = wallCells.Min(i => i % Plan.Width) + 1.5f, x1 = wallCells.Max(i => i % Plan.Width) - 0.5f;
            float z0 = wallCells.Min(i => i / Plan.Width) + 1.5f, z1 = wallCells.Max(i => i / Plan.Width) - 0.5f;
            var blocked = GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.bounds.size.y > 0.25f && transform.InverseTransformPoint(r.bounds.min).y < 2.5f).Select(r => r.bounds).ToList();
            var spots = new List<Vector3>();
            bool walled = InsideWalls(Courtyard);   // false where the courtyard flood leaks (an open layout): no inside test then
            for (float x = x0; x <= x1; x += spacing / S)
                for (float z = z0; z <= z1; z += spacing / S)
                {
                    Vector3 p = Cell(x, 0.06f, z);
                    var foot = new Rect(p.x - clear, p.z - clear, clear * 2, clear * 2);
                    if (paving.Concat(pavingCuts).Any(r => r.Overlaps(foot))) continue;
                    if (InKeepApron(p, clear) || BeforeTowerDoor(p, clear)) continue;   // 1.0.5 (owner): gimmicks no longer crowd the keep door
                    if (walled && !InsideWalls(p)) continue;   // 1.0.5: not in a pocket behind a curtain (Redoubt's kennel)
                    Vector3 w = transform.TransformPoint(p + Vector3.up);
                    if (blocked.Any(b => b.SqrDistance(w) < clear * clear)) continue;
                    spots.Add(p);
                }
            return spots;
        }
        // Many cages, empty for now (prisoners come later as their own feature): a large pen first, then small lever
        // cages spread across the open yard, all 3.3 m tall so a standing person fits.
        public const float YardCageHeight = 3.3f;
        void BodiusCages()
        {
            var spots = YardSpots(3.8f, 1.2f);
            if (spots.Count == 0) { Debug.LogWarning("[Forts] Bodius: no yard ground for the prisoners' pen"); return; }
            var pen = spots.OrderByDescending(p => p.magnitude).First(); var used = new List<Vector3> { pen };
            Cage(21, pen, 2.4f, 3.0f, YardCageHeight); Cages.Add(transform.Find("Prison cage 21 sliding gate"));
            Physics.SyncTransforms();
            var small = YardSpots(2.7f, 1.2f).Where(p => used.All(u => Vector3.Distance(u, p) > 6.5f)).OrderByDescending(p => p.magnitude).ToList();
            for (int n = 0; n < 5 && small.Count > 0; n++)
            {
                var at = small[0]; used.Add(at);
                Cage(22 + n, at, 1.45f, 1.6f, YardCageHeight); Cages.Add(transform.Find("Prison cage " + (22 + n) + " sliding gate"));
                small = small.Where(p => used.All(u => Vector3.Distance(u, p) > 6.0f)).ToList();
            }
            Debug.Log("[Forts] Bodius cages: " + Cages.Count(c => c != null));
        }
        // Builds south-facing (as the shared builders do), then turns everything it made by `yaw` about `pivot`.
        Transform Turned(string name, Vector3 pivot, float yaw, System.Action build)
        {
            var before = new HashSet<Transform>(transform.Cast<Transform>());
            build();
            var root = new GameObject(name).transform; root.SetParent(transform, false); root.localPosition = pivot;
            foreach (var t in transform.Cast<Transform>().ToList()) if (!before.Contains(t) && t != root) t.SetParent(root, true);
            root.localRotation = Quaternion.Euler(0, yaw, 0);
            return root;
        }
        public Transform BodiusBarracks, BodiusWarehouse;
        // A barracks with a working door against the middle tower of the south wall, and a small warehouse against the keep's
        // north wall, both opening onto the yard. Yard dressing standing in their way is taken out.
        void BodiusBuildings()
        {
            var south = Plan.Buildings.Where(t => t.Kind >= 30 && t.Kind <= 34).OrderBy(t => Mathf.Abs(t.X + t.Width / 2f - Plan.Width / 2f) + t.Z).First();
            Vector3 face = Cell(south.X + south.Width / 2f, 0, south.Z + south.Depth);
            Vector3 barracks = face + new Vector3(0, 0, 3.1f + 0.05f);
            BodiusBarracks = Turned("Bodius barracks", barracks, 180, () => BuildBarracks(barracks, false));
            var keep = Plan.Buildings.Single(b => b.Kind == 38);
            var store = new FortBuilding { Kind = HallKind, X = keep.X + 1, Z = keep.Z + keep.Depth, Width = keep.Width - 2, Depth = 4, Use = "Warehouse" };
            Vector3 middle = Cell(store.X + store.Width / 2f, 0, store.Z + store.Depth / 2f);
            BodiusWarehouse = Turned("Bodius warehouse", middle, 180, () => Hall(store));
            Physics.SyncTransforms();
            var footprints = new[] { BodiusBarracks, BodiusWarehouse }.Select(t => t.GetComponentsInChildren<Renderer>().Select(r => r.bounds).Aggregate((x, y) => { x.Encapsulate(y); return x; })).ToList();
            var decorations = transform.Find("Fort decorations");
            if (decorations != null)
                foreach (Transform d in decorations)
                {
                    var r = d.GetComponentInChildren<Renderer>();
                    if (r != null && footprints.Any(f => { var g = f; g.Expand(new Vector3(1.2f, 0, 1.2f)); return g.Intersects(r.bounds); })) d.gameObject.SetActive(false);
                }
        }
        // The warlord's chamber (second storey since 0.9.0): a canopied great bed, his companions about the room, lights.
        static readonly Vector2Int[] CompanionFlats = { new Vector2Int(184, 8), new Vector2Int(184, 6), new Vector2Int(184, 10), new Vector2Int(184, 11),
            new Vector2Int(184, 13), new Vector2Int(184, 27), new Vector2Int(186, 33), new Vector2Int(186, 34), new Vector2Int(186, 35) };
        // 0.9.2: the south brazier stands out in the room (where a companion now on the roof was), clear of the window.
        void WarlordHall(Vector3 ground)
        {
            var bed = GreatBed(ground + new Vector3(3.1f, 0, 3.3f), "Warlord's great bed");
            var spots = new[] { new Vector3(1.2f, 0, 2.0f), new Vector3(4.9f, 0, 1.6f), new Vector3(1.6f, 0, 4.9f), new Vector3(4.9f, 0, 4.9f), new Vector3(0.6f, 0, -0.4f),
                new Vector3(3.2f, 0, -0.2f), new Vector3(4.9f, 0, -1.6f), new Vector3(2.4f, 0, -3.6f), new Vector3(4.6f, 0, -4.4f) };
            for (int i = 0; i < CompanionFlats.Length; i++)
            {
                var flat = CompanionFlats[i];
                // 0.9.1 (owner): the seated one (184/27) is gone, the sitting blonde (184/11) is on the bed, the crawling one (184/13)
                // is in the throne room, and the 186 figures are brought down to the 184 people's size.
                if (flat == new Vector2Int(184, 27)) continue;
                Vector3 at = ground + spots[i];
                if (flat == new Vector2Int(184, 11)) { var top = bed.GetComponent<Renderer>().bounds; at = transform.InverseTransformPoint(new Vector3(top.center.x - 0.4f, top.max.y, top.center.z)); }
                if (flat == new Vector2Int(184, 13)) at = crawlerSpot;
                // 0.9.2 (owner): the 186 figures stand on the keep roof (scaling them used to lift them ~0.7 m above it).
                if (flat.x == 186) at.y = KeepLevel(KeepFloorCount);
                var prop = PlaceFlat("Warlord's companion " + i, flat.x, flat.y, at, transform); Companions.Add(prop);
                if (flat.x == 186) { prop.transform.localScale *= 0.31f; StandOnFloor(prop, at); }   // ~6 m standing figures to ~1.85 m
                // 0.9.2 (owner): the sitting blonde sinks until her folded left leg (row 35 of the sprite's 53) rests on the mattress;
                // the foot hanging below it is hidden inside the bed.
                if (flat == new Vector2Int(184, 11)) StandOnFloor(prop, at + Vector3.down * prop.GetComponent<Billboard>().Summary.Size.y * BedLegLine);
                MakeTalkable(prop, new FortDecoration { Archive = flat.x, Record = flat.y, Faction = 512 }, 800 + i); ExtraTalkers.Add(prop);
            }
            Flats(ground, "Warlord's hall", new[] { new Vector4(205, 18, 5.0f, 3.2f), new Vector4(205, 19, 5.0f, -3.0f), new Vector4(210, 0, 0.4f, 3.6f),
                new Vector4(210, 0, 2.6f, -3.4f), new Vector4(211, 14, 0.4f, -4.8f), new Vector4(205, 42, 1.1f, -4.9f), new Vector4(210, 5, 2.0f, 1.2f) });
        }

        public const float BedLegLine = 18f / 53;   // 184/11: rows below the underside of her folded leg
        // Puts a billboard's base on `floor` whatever its scale (DFU's AlignBillboardToBase ignores scale and adds up when repeated).
        void StandOnFloor(GameObject flat, Vector3 floor)
        {
            float tall = flat.GetComponent<Billboard>().Summary.Size.y * flat.transform.localScale.y;
            flat.transform.position = transform.TransformPoint(floor) + Vector3.up * tall / 2;
        }
        // A canopied great bed: a widened native bed with four posts and a timber canopy, centred on `bed` (floor point).
        GameObject GreatBed(Vector3 bed, string name = "Great bed")
        {
            var frame = PlaceAlong(name, 41000, bed, 3.0f, true, transform);
            frame.transform.localScale = Vector3.Scale(frame.transform.localScale, new Vector3(1, 1, 2.0f)); Settle(frame, bed);
            var b = frame.GetComponent<Renderer>().bounds; Vector3 lo = transform.InverseTransformPoint(b.min), hi = transform.InverseTransformPoint(b.max);
            foreach (float x in new[] { lo.x - 0.1f, hi.x + 0.1f })
                foreach (float z in new[] { lo.z - 0.1f, hi.z + 0.1f })
                    Box("Great bed post", new Vector3(x, bed.y + 1.2f, z), new Vector3(0.14f, 2.4f, 0.14f), 2);
            Box("Great bed canopy", new Vector3((lo.x + hi.x) / 2, bed.y + 2.45f, (lo.z + hi.z) / 2), new Vector3(hi.x - lo.x + 0.34f, 0.1f, hi.z - lo.z + 0.34f), 2)
                .GetComponent<Collider>().enabled = false;
            return frame;
        }

        // Bodius keep (0.9.0): ground floor a prison of lever cages (empty), first storey the warlord's throne room (worn iron
        // throne on a dais between two braziers, a heap of treasure in each back corner, a woman kneeling to the throne),
        // second storey his chamber with the great bed and companions. The stairs keep the shared west/east lanes.
        public GameObject Throne { get; private set; }
        public GameObject Venerant { get; private set; }
        public readonly List<GameObject> TreasurePiles = new List<GameObject>();
        public readonly List<Vector3> ThroneLootSpots = new List<Vector3>();
        Vector3 crawlerSpot;
        static readonly int[] CoinHeaps = { 1, 2, 39, 44 };   // TEXTURE.216 coin piles
        void ThroneLoot(Vector3 local)
        {
            int i = ThroneLootSpots.IndexOf(local);
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, transform.TransformPoint(local), transform,
                DaggerfallLootDataTables.randomTreasureArchive, CoinHeaps[i % CoinHeaps.Length], DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior;
            loot.customDrop = true;
            loot.name = (Plan.Special == "Karen" ? "Treasury coin heap " : "Warlord's coin heap ") + i;
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(40 + 25 * i));
            if (i % 2 == 0) loot.Items.AddItem(ItemBuilder.CreateRandomGem());
        }
        // The 3D treasure piles are loot containers (owner, 0.15.7): gold and riches, saved as fort loot. Each pile is a child of
        // its hidden container, so it goes when the player empties it, as Daggerfall's own treasure piles do.
        void LinkPileLoot(FortPopulation state)
        {
            if (TreasurePiles.Count == 0) return;
            if (state.PileLoot == null || state.PileLoot.Length != TreasurePiles.Count)
                state.PileLoot = TreasurePiles.Select((pile, i) => PileLoot(pile, i).LoadID).ToArray();
            var containers = GetComponentsInChildren<DaggerfallLoot>(true);
            for (int i = 0; i < TreasurePiles.Count; i++)
            {
                var pile = TreasurePiles[i];
                var loot = containers.FirstOrDefault(l => l.LoadID == state.PileLoot[i]);
                if (loot == null) { pile.SetActive(false); continue; }   // emptied on an earlier visit
                // Native restores rebuild the container as a coin-heap billboard (or another mod's model); the 3D pile stands in.
                foreach (var r in loot.GetComponentsInChildren<Renderer>(true)) r.enabled = false;
                foreach (var c in loot.GetComponentsInChildren<Collider>(true)) c.enabled = false;
                var box = loot.gameObject.AddComponent<BoxCollider>();
                box.isTrigger = true;   // the pile's own collider stays solid inside; activation rays meet this box first
                box.center = loot.transform.InverseTransformPoint(pile.transform.TransformPoint(Vector3.up * 0.32f));
                box.size = new Vector3(1.8f, 0.75f, 1.8f);
                pile.transform.SetParent(loot.transform, true);
            }
        }
        DaggerfallLoot PileLoot(GameObject pile, int i)
        {
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, pile.transform.position, transform,
                DaggerfallLootDataTables.randomTreasureArchive, CoinHeaps[i % CoinHeaps.Length], DaggerfallUnity.NextUID, adjustPosition: false);
            loot.WorldContext = WorldContext.Exterior;
            loot.customDrop = true;
            loot.name = pile.name + " loot";
            var rng = new System.Random(LocationId * 13 + i);
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(300 + 50 * rng.Next(5)));
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomJewellery());
            return loot;
        }
        void BodiusKeep(Vector3 p, float east, float south, float north)
        {
            for (int i = 0; i < 3; i++) Cage(1 + i, new Vector3(east - 1.6f, 0.06f, p.z - 3.6f + i * 3.6f));
            Cage(4, new Vector3(east - 5.5f, 0.06f, north - 1.6f));
            Flats(p + Vector3.up * 0.06f, "Keep prison", new[] { new Vector4(210, 20, 1.0f, -4.7f), new Vector4(211, 18, -1.4f, 1.0f), new Vector4(205, 0, 0.6f, -2.0f), new Vector4(210, 21, -1.5f, 4.8f) });
            float y = KeepLevel(1);
            WarlordSpot = new Vector3(east - 2.5f, y, p.z);   // 0.19.0 Bodius Copper-Beard stands before his throne (FortWarlord.cs)
            Throne = DungeonArt.Throne("Warlord's throne", transform);
            Throne.transform.localPosition = new Vector3(east - 1.25f, y, p.z); Throne.transform.localRotation = Quaternion.Euler(0, -90, 0);
            foreach (float side in new[] { -1f, 1f }) PlaceFlat("Throne brazier", 210, 0, new Vector3(east - 1.4f, y + 0.2f, p.z + side * 1.95f), transform);
            int n = 0;
            foreach (float z in new[] { north - 1.15f, south + 1.15f })
            {
                var pile = DungeonArt.TreasurePile("Warlord's treasure " + n, transform, LocationId * 7 + n);
                pile.transform.localPosition = new Vector3(east - 1.3f, y, z); pile.transform.localRotation = Quaternion.Euler(0, 90 + n * 25, 0); TreasurePiles.Add(pile); n++;
            }
            // DET woman (10014/1) kneeling to the throne, before the south brazier (0.9.1, owner); a companion crawls where she was.
            Venerant = PlaceFlat("Throne venerant", 10014, 1, new Vector3(east - 3.3f, y, p.z - 2.1f), transform);
            crawlerSpot = new Vector3(east - 4.4f, y, p.z + 1.2f);
            // 0.9.1 (owner): lootable heaps of coin scattered off the walk to the throne (spawned once, saved as fort loot).
            foreach (var spot in new[] { new Vector3(east - 3.4f, y, north - 0.9f), new Vector3(east - 6.2f, y, south + 0.9f), new Vector3(east - 7.4f, y, north - 1.0f), new Vector3(east - 4.8f, y, south + 0.8f) })
                ThroneLootSpots.Add(spot);
            PlaceFlat("Throne room candle", 210, 21, new Vector3(p.x + 0.4f, y, north - 1.1f), transform);
            WarlordHall(new Vector3(p.x, KeepLevel(2) + 0.02f, p.z));
        }

        // --- Mages Guild retreat: the great round donjon ----------------------------------------------------------------
        void Donjon(FortBuilding b)
        {
            float x = b.X + b.Width / 2f, z = b.Z + b.Depth / 2f; Vector3 p = Cell(x, 0, z);
            float radius = Mathf.Min(b.Width, b.Depth) * S / 2; int floors = KeepFloorCount;
            var levels = Enumerable.Range(0, floors + 1).Select(k => k * SpiralTurnHeight).ToArray();
            pavingCuts.Add(new Rect(p.x - radius, p.z - radius, radius * 2, radius * 2));
            HollowTower("Keep donjon", p, radius, levels, -90, new float[0], false);
            float top = levels[floors];
            // A machicolated crown on corbels, and the guild's flagpole over the roof.
            Prism("Keep donjon crown", p, radius + 0.35f, 36, 0, top - 0.45f, top + 0.05f, 1, false, radius);
            for (int i = 0; i < 36; i++)
            {
                Vector3 at = Around(p, radius + 0.15f, i * 10, top - 0.75f);
                Box("Keep donjon corbel", at, new Vector3(0.24f, 0.4f, 0.3f), 1, null, Quaternion.LookRotation(new Vector3(at.x - p.x, 0, at.z - p.z)));
            }
            Box("Keep donjon flagpole", p + Vector3.up * (top + 3.0f), new Vector3(0.12f, 6.0f, 0.12f), 2);
            // The Mages Guild emblem (owner art, 0.9.0) high on the drum, facing the gate; set 0.12 m out to clear the curve.
            var emblem = DungeonArt.Texture("mages_guild_symbol");
            if (emblem != null)
            {
                var gate = MainGate; Vector3 g = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);   // Arrival is not set yet here
                float toGate = Mathf.Atan2(g.z - p.z, g.x - p.x) * Mathf.Rad2Deg; Vector3 face = Around(Vector3.zero, 1, toGate, 0);
                Hang("mages_guild_symbol", emblem, Around(p, radius + 0.12f, toGate, top * 0.66f + 1.1f), face, 2.2f);
            }
            KeepFoot = Around(p, radius - HollowWall - SpiralWidth - 0.8f, -90, 0); KeepTop = p + Vector3.up * top;
            // Hall, library, alchemy laboratory, the masters' study; the roof is a scrying platform.
            FurnishDisc(p, 0.04f, "Donjon hall", new[] { new Vector4(210, 5, 0.0f, 0.0f), new Vector4(205, 25, 0.6f, 2.6f), new Vector4(205, 24, -1.8f, 2.4f) }, 182, 41, 0);
            if (floors >= 2) FurnishDisc(p, levels[1], "Donjon library", new[] { new Vector4(209, 0, 1.0f, 2.2f), new Vector4(209, 1, 1.8f, 1.2f), new Vector4(209, 3, -1.6f, 2.0f),
                new Vector4(209, 5, -2.2f, 0.6f), new Vector4(209, 6, 2.4f, -0.6f), new Vector4(210, 5, 0.0f, 0.0f) }, 182, 40, 1);
            if (floors >= 3) FurnishDisc(p, levels[2], "Donjon laboratory", new[] { new Vector4(208, 2, 1.4f, 1.6f), new Vector4(208, 3, -1.4f, 1.8f), new Vector4(208, 6, 2.2f, -0.4f),
                new Vector4(208, 1, -2.2f, -0.2f), new Vector4(210, 5, 0.0f, 0.0f) }, 10014, 2, 2);   // DET alchemist (0.9.0; was the oversized child 186/39)
            if (floors >= 4) FurnishDisc(p, levels[3], "Donjon study", new[] { new Vector4(208, 0, 1.6f, 1.4f), new Vector4(209, 7, -1.6f, 1.6f), new Vector4(209, 4, 2.0f, -0.8f),
                new Vector4(210, 5, 0.8f, 1.8f) }, 182, 40, 3);
            Flats(p + Vector3.up * top, "Donjon scrying platform", new[] { new Vector4(208, 4, 1.0f, 1.0f), new Vector4(208, 0, -1.2f, 1.0f) });
        }
        // Props on one storey's floor disc (offsets from the middle) and a talkable Mages Guild member (faction 40).
        void FurnishDisc(Vector3 p, float y, string label, Vector4[] props, int mageArchive, int mageRecord, int index)
        {
            Flats(new Vector3(p.x, y, p.z), label, props);
            var mage = PlaceFlat(label + " mage", mageArchive, mageRecord, new Vector3(p.x - 1.0f, y, p.z - 1.2f), transform);
            MakeTalkable(mage, new FortDecoration { Archive = mageArchive, Record = mageRecord, Faction = 40 }, 850 + index); ExtraTalkers.Add(mage);
        }

        // --- Fort Civita --------------------------------------------------------------------------------------------------
        // The piazza's bell tower: the square tower carried up to a belfry with open arches and a pyramid roof.
        public DungeonLadder BellLadder { get; private set; }
        void BellTower(FortBuilding b)
        {
            SquareTower(b);
            float x = b.X + b.Width / 2f, z = b.Z + b.Depth / 2f, w = b.Width * S, d = b.Depth * S; Vector3 c = Cell(x, 0, z);
            // The shaft rises from the middle of the deck, leaving a 1.6 m walk round it (the rampart stair may land here).
            float sw = w - 3.2f, sd = d - 3.2f;
            Box("Bell tower shaft", c + Vector3.up * 10.8f, new Vector3(sw, 9.6f, sd));
            foreach (float dx in new[] { -1f, 1f }) foreach (float dz in new[] { -1f, 1f })
                Box("Belfry pier", c + new Vector3(dx * (sw / 2 - 0.35f), 17.2f, dz * (sd / 2 - 0.35f)), new Vector3(0.7f, 3.2f, 0.7f));
            Box("Belfry floor", c + Vector3.up * 15.6f, new Vector3(sw, 0.2f, sd), 1);
            Box("Belfry cornice", c + Vector3.up * 18.9f, new Vector3(sw + 0.3f, 0.3f, sd + 0.3f), 1);
            BelfryBell(c, sw);   // 0.9.0: a swinging gold bell on a rope (FortCivita.cs) instead of the old block
            // 0.9.1 (owner): a ladder up the shaft face towards the town, from the deck walk to the belfry floor.
            Vector3 face = Mathf.Abs(c.x) > Mathf.Abs(c.z) ? new Vector3(-Mathf.Sign(c.x), 0, 0) : new Vector3(0, 0, -Mathf.Sign(c.z));
            BellLadder = DungeonLadder.Create(transform, c + face * ((Mathf.Abs(face.x) > 0 ? sw : sd) / 2 + 0.05f) + Vector3.up * 6.0f, 15.7f - 6.0f + 1.15f, Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg);
            Cone("Bell tower roof", c, sw / 2 * 1.42f + 0.25f, 4, 45, 19.0f, 22.0f);
        }
        // The mesa: the valley floor is carved 36 m down around the town and faced with rock cliffs; the valley rises
        // back to the natural ground well inside the map pixel, so neighbouring terrain still matches at the tile edges.
        // 0.9.0: the hill falls away over a 45 m slope with an uneven rim (no sheer cylinder), into a 50 m valley floor.
        public const float MesaDrop = 36, CliffBand = 45, ValleyWidth = 50, RampWidth = 90;
        // Extra rim distance by bearing (0..+9.5 m), so the hill is not a perfect circle.
        public static float RimNoise(float radians) { return 4.5f + 3.0f * Mathf.Sin(3 * radians + 1.3f) + 2.0f * Mathf.Sin(7 * radians + 0.4f); }
        TerrainData carvedData; float[,] carvedHeights;
        void CarveMesa(Terrain ground)
        {
            if (ground == null || ground.terrainData == null) return;
            var data = ground.terrainData; int res = data.heightmapResolution;
            // MatchGround runs on every location update: carve fresh heights only (DFU regenerates them when the tile streams).
            if (data == carvedData && carvedHeights != null && carvedHeights.GetLength(0) == res && data.GetHeights(0, 0, res, res).Cast<float>().SequenceEqual(carvedHeights.Cast<float>())) return;
            MesaRadius = Mathf.Sqrt(HalfX * HalfX + HalfZ * HalfZ) + 4;
            float[,] h = data.GetHeights(0, 0, res, res); Vector3 origin = ground.transform.position, size = data.size, centre = transform.position;
            for (int i = 0; i < res; i++)
                for (int j = 0; j < res; j++)
                {
                    float wx = origin.x + j / (float)(res - 1) * size.x, wz = origin.z + i / (float)(res - 1) * size.z;
                    float dist = new Vector2(wx - centre.x, wz - centre.z).magnitude - MesaRadius - RimNoise(Mathf.Atan2(wz - centre.z, wx - centre.x)), drop = 0;
                    if (dist > 0 && dist < CliffBand) { float t = dist / CliffBand; drop = t * t * t * (t * (6 * t - 15) + 10); }
                    else if (dist >= CliffBand && dist < CliffBand + ValleyWidth) drop = 1;
                    else if (dist >= CliffBand + ValleyWidth && dist < CliffBand + ValleyWidth + RampWidth) drop = 1 - Mathf.SmoothStep(0, 1, (dist - CliffBand - ValleyWidth) / RampWidth);
                    h[i, j] = Mathf.Max(0, h[i, j] - drop * MesaDrop / size.y);
                }
            data.SetHeights(0, 0, h); carvedData = data; carvedHeights = h;
            // DFU's own nature layout again so no tree floats over the valley (the slope keeps its natural ground texture).
            var batch = ground.GetComponentsInChildren<DaggerfallBillboardBatch>(true).FirstOrDefault(b => b.transform.parent == ground.transform);
            var dfTerrain = ground.GetComponent<DaggerfallTerrain>();
            if (batch != null && dfTerrain != null && GameManager.HasInstance)
            {
                DaggerfallUnity.Instance.TerrainNature.LayoutNature(dfTerrain, batch, GameManager.Instance.StreamingWorld.TerrainScale, 1);
                batch.Apply();
            }
            CivitaBridge(ground);
        }
        // The long bridge from the west gate over the valley to the far rim, on stone piers, sloping to the far ground.
        void CivitaBridge(Terrain ground)
        {
            if (Bridge != null) Destroy(Bridge.gameObject);
            Bridge = new GameObject("Civita bridge").transform; Bridge.SetParent(transform, false);
            var gate = MainGate; Vector3 c = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            Vector3 dir = Arrival - Courtyard; dir.y = 0; dir.Normalize(); var turn = Quaternion.LookRotation(dir);
            float half = (Mathf.Abs(dir.x) > 0.5f ? gate.Width : gate.Depth) * S / 2;
            Vector3 mouth = c + dir * half;
            float reach = MesaRadius + CliffBand + ValleyWidth + RampWidth - new Vector2(mouth.x, mouth.z).magnitude + 6;
            Vector3 worldEnd = transform.TransformPoint(mouth + dir * reach);
            float endY = ground.SampleHeight(worldEnd) + ground.transform.position.y - transform.position.y;
            const float segment = 6;
            int count = Mathf.CeilToInt(reach / segment);
            // 0.9.0: one even grade from the gate to the far ground (no level run ending in a steep ramp).
            System.Func<float, float> rise = t => Mathf.Lerp(0.3f, endY + 0.3f, t / reach);
            for (int i = 0; i < count; i++)
            {
                float t0 = i * segment, t1 = Mathf.Min(reach, t0 + segment), tm = (t0 + t1) / 2;
                Vector3 a = mouth + dir * t0 + Vector3.up * rise(t0), b = mouth + dir * t1 + Vector3.up * rise(t1), mid = (a + b) / 2;
                var slope = Quaternion.LookRotation(b - a);
                Box("Civita bridge deck", mid + Vector3.down * 0.2f, new Vector3(3.0f, 0.4f, (b - a).magnitude + 0.05f), 3, Bridge, slope);
                foreach (float side in new[] { -1f, 1f })
                    Box("Civita bridge parapet", mid + turn * Vector3.right * (side * 1.6f) + Vector3.up * 0.45f, new Vector3(0.3f, 0.9f, (b - a).magnitude + 0.05f), 0, Bridge, slope);
                if (i % 3 == 1)
                {
                    Vector3 foot = transform.TransformPoint(mouth + dir * tm);
                    float floor = ground.SampleHeight(foot) + ground.transform.position.y - transform.position.y - 1, top = rise(tm) - 0.4f;
                    if (top - floor > 1.5f) Box("Civita bridge pier", mouth + dir * tm + Vector3.up * ((floor + top) / 2), new Vector3(2.4f, top - floor, 2.4f), 0, Bridge, turn);
                }
            }
        }
    }
}
