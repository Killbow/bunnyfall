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
    // Fort Civita, 0.9.0 (owner playtest): the long north and south curtains become outward arcs through the corner towers
    // with a new drum at the middle of each; every wall tower carries a slender spire turret; a tall enterable tower rises
    // from the keep roof; the keep is a lord's palace (audience hall, banquet hall, bedchamber); the belfry holds a gold
    // bell that swings and tolls the hour.
    public partial class FortLevel
    {
        // Bulge 21 m (owner: larger town): the arc towers stand about 49 m out, inside the 51.2 m flattened location block.
        public const float CivitaBulge = 21, CivitaTowerRadius = 3.6f;
        public readonly List<Vector3> CivitaArcTowers = new List<Vector3>();
        public readonly List<Transform> Spires = new List<Transform>();
        public Transform KeepTower { get; private set; }
        public DungeonBell Bell { get; private set; }
        public DungeonTrigger BellPull { get; private set; }
        struct Arc { public Vector3 Centre, A, B; public float Radius; }
        readonly List<Arc> arcs = new List<Arc>();

        // Before anything is built: the straight north and south wall rows give way to the arcs.
        void CivitaOpenSides()
        {
            var walls = Enumerable.Range(0, Plan.Cells.Length).Where(i => Plan.Cells[i] >= 10 && Plan.Cells[i] <= 13).ToList();
            int z0 = walls.Min(i => i / Plan.Width), z1 = walls.Max(i => i / Plan.Width);
            foreach (int i in walls) if (i / Plan.Width == z0 || i / Plan.Width == z1) Plan.Cells[i] = 0;
        }
        void BuildCivita()
        {
            var corners = Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 33).Select(b => Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f)).ToList();
            foreach (float side in new[] { -1f, 1f })
            {
                var ends = corners.Where(c => Mathf.Sign(c.z) == side).OrderBy(c => c.x).ToList();
                if (ends.Count < 2) continue;
                Vector3 a = ends.First(), b = ends.Last(), mid = (a + b) / 2 + Vector3.forward * side * CivitaBulge;
                float half = (b.x - a.x) / 2, radius = (half * half + CivitaBulge * CivitaBulge) / (2 * CivitaBulge);
                arcs.Add(new Arc { A = a, B = b, Radius = radius, Centre = mid - Vector3.forward * side * radius });
                CivitaArcTowers.Add(mid);
            }
            foreach (var arc in arcs) CurtainArc(arc);
            foreach (var m in CivitaArcTowers) ArcTower(m);
            OpenArcEnds();
            var armed = BallistaTowers();
            foreach (var t in Plan.Buildings.Where(b => b.Kind >= 30 && b.Kind <= 33 && !armed.Contains(b)))
                Spire(Cell(t.X + t.Width / 2f, 0, t.Z + t.Depth / 2f));
            foreach (var m in CivitaArcTowers) Spire(m);
            KeepSpire();
        }
        bool OnArc(Vector3 p, float within)
        {
            return arcs.Any(a => Mathf.Abs(Vector2.Distance(new Vector2(p.x, p.z), new Vector2(a.Centre.x, a.Centre.z)) - a.Radius) < within &&
                p.x > a.A.x - 0.5f && p.x < a.B.x + 0.5f);
        }
        // Curtain on a circle through both corner towers: 1.8 m thick, wall walk at 6 m, merlons along the outer edge.
        void CurtainArc(Arc arc)
        {
            float from = Mathf.Atan2(arc.A.z - arc.Centre.z, arc.A.x - arc.Centre.x), to = Mathf.Atan2(arc.B.z - arc.Centre.z, arc.B.x - arc.Centre.x);
            float sweep = Mathf.DeltaAngle(from * Mathf.Rad2Deg, to * Mathf.Rad2Deg) * Mathf.Deg2Rad;
            int pieces = Mathf.CeilToInt(Mathf.Abs(sweep) * arc.Radius / 1.8f);
            var towers = new List<Vector3> { arc.A, arc.B }.Concat(CivitaArcTowers).ToList();
            for (int i = 0; i < pieces; i++)
            {
                float t0 = from + sweep * i / pieces, t1 = from + sweep * (i + 1) / pieces, tm = (t0 + t1) / 2;
                Vector3 p0 = arc.Centre + new Vector3(Mathf.Cos(t0), 0, Mathf.Sin(t0)) * arc.Radius, p1 = arc.Centre + new Vector3(Mathf.Cos(t1), 0, Mathf.Sin(t1)) * arc.Radius;
                Vector3 mid = (p0 + p1) / 2, outward = new Vector3(Mathf.Cos(tm), 0, Mathf.Sin(tm));
                float clear = towers.Min(c => Vector3.Distance(new Vector3(c.x, 0, c.z), mid));
                if (clear < CivitaTowerRadius - 1.0f) continue;   // hidden inside a drum
                var turn = Quaternion.LookRotation(p1 - p0);
                Box("Civita curtain arc", mid + Vector3.up * 2.9f, new Vector3(S, 6.2f, Vector3.Distance(p0, p1) + 0.12f), 0, null, turn);
                if (clear > CivitaTowerRadius + 0.4f)
                    Box("Civita arc merlon", mid + outward * (S / 2 - 0.3f) + Vector3.up * 6.55f, new Vector3(0.6f, 1.1f, 0.9f), 0, null, turn);
            }
        }
        // A round drum like the corner towers (open crenellated deck), open where the arc walks meet it.
        void ArcTower(Vector3 c)
        {
            const int sides = 20; float r = CivitaTowerRadius;
            Prism("Arc tower drum", c, r, sides, 0, -0.2f, 6.0f, 0, true);
            Prism("Tower string course", c, r + 0.14f, sides, 0, 5.48f, 5.72f, 1, false, r);
            int count = Mathf.Max(6, Mathf.FloorToInt(2 * Mathf.PI * (r - 0.33f) / 1.8f));
            for (int i = 0; i < count; i++)
            {
                Vector3 at = Around(c, r - 0.33f, (i + 0.5f) * 360f / count, 0);
                if (OnArc(at, 1.3f)) continue;
                Box("Tower merlon", at + Vector3.up * 6.55f, new Vector3(0.9f, 1.1f, 0.62f), 0, null, Quaternion.LookRotation(at - c));
            }
        }
        // Corner drums lose the merlons that would block the new arc walks (the straight walls they served are gone).
        void OpenArcEnds()
        {
            foreach (Transform child in transform.Cast<Transform>().ToList())
                if (child.name == "Tower merlon" && child.localPosition.y > 6 && OnArc(child.localPosition, 1.3f) &&
                    CivitaArcTowers.All(m => Vector3.Distance(m, new Vector3(child.localPosition.x, 0, child.localPosition.z)) > CivitaTowerRadius))
                { child.GetComponent<Renderer>().enabled = false; child.GetComponent<Collider>().enabled = false; Destroy(child.gameObject); }
        }
        // A slender stair turret on a tower deck: a 1.25 m drum with a timber door facing the town and a tall pointed roof.
        void Spire(Vector3 c)
        {
            var root = new GameObject("Civita spire").transform; root.SetParent(transform, false); Spires.Add(root);
            const float r = 1.25f, y0 = 6.0f, y1 = 10.6f;
            Prism("Spire drum", c, r, 12, 0, y0, y1, 0, false).transform.SetParent(root, true);
            Prism("Spire string course", c, r + 0.1f, 12, 0, y1 - 0.4f, y1 - 0.2f, 1, false, r).transform.SetParent(root, true);
            Cone("Spire roof", c, r + 0.3f, 12, 0, y1 - 0.05f, y1 + 3.6f).transform.SetParent(root, true);
            Vector3 toTown = new Vector3(-c.x, 0, -c.z).normalized, door = c + toTown * (r + 0.03f);
            Box("Spire door", door + Vector3.up * (y0 + 1.1f), new Vector3(0.9f, 2.1f, 0.08f), 2, root, Quaternion.LookRotation(toTown));
            Box("Spire door lintel", door + Vector3.up * (y0 + 2.25f) + toTown * 0.04f, new Vector3(1.2f, 0.22f, 0.12f), 1, root, Quaternion.LookRotation(toTown));
        }
        // The keep's tall tower: an enterable drum on the keep roof (door towards the roof stair), climbing by a spiral to a
        // walled deck under a conical slate roof, the highest point of the town.
        void KeepSpire()
        {
            var keep = Plan.Buildings.Single(b => b.Kind == 38);
            Vector3 p = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f), c = p + new Vector3(2.3f, 0, -0.8f);
            float roof = KeepLevel(KeepFloorCount), door = Mathf.Atan2(KeepTop.z - c.z, KeepTop.x - c.x) * Mathf.Rad2Deg;
            KeepTower = HollowTower("Keep tower", c, 3.2f, new[] { 0f, 6.6f }, door, new float[0], true, roof);
            TowerChestSpot = c + Vector3.up * (roof + 6.6f);
        }
        // 0.9.3 (owner): a treasure chest on the keep tower's top floor with decent mid-tier loot, placed once (fort loot).
        public Vector3? TowerChestSpot;
        void TowerChest()
        {
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, transform.TransformPoint(TowerChestSpot.Value), transform,
                205, 21, DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior; loot.customDrop = true; loot.name = "Keep tower chest";   // already stands on its base
            // Mid tier: what a level 4-6 adventurer finds (iron to dwarven), whatever the player's level.
            var player = GameManager.Instance.PlayerEntity; var rng = new System.Random(LocationId);
            loot.Items.AddItem(ItemBuilder.CreateRandomWeapon(4 + rng.Next(3)));
            loot.Items.AddItem(ItemBuilder.CreateRandomArmor(4 + rng.Next(3), player.Gender, player.Race));
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomPotion());
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(180 + rng.Next(120)));
        }

        // --- the bell --------------------------------------------------------------------------------------------------
        void BelfryBell(Vector3 c, float sw)
        {
            Box("Belfry beam", c + Vector3.up * 18.62f, new Vector3(sw, 0.26f, 0.26f), 2);
            var pivot = DungeonArt.Bell("Belfry bell", transform, c + Vector3.up * 18.49f, 0.35f);
            Bell = pivot.gameObject.AddComponent<DungeonBell>(); Bell.Clip = DungeonArt.Sound("bell-toll.ogg");
            pivot.gameObject.AddComponent<FortBellClock>().Bell = Bell;
            BellPull = Session.AddBellPull(pivot.Find("Belfry bell body").gameObject, "belfry-bell", Bell);   // Grab or hit to ring it
        }

        // --- the palace keep -------------------------------------------------------------------------------------------
        // Ground: the lord's audience hall (carpet from the door to a gilded throne, columns, braziers). First storey: a
        // banquet hall. Second storey: the lord's bedchamber with a canopied bed.
        void CivitaPalace(Vector3 p, float east, float south, float north)
        {
            var carpet = DungeonArt.Material(DungeonArt.Carpet()); owned.Add(carpet);
            System.Action<string, Vector3, Vector3> rug = (name, at, size) =>
            {
                var go = Box(name, at, size, 2); go.GetComponent<Collider>().enabled = false;
                var mesh = go.GetComponent<MeshFilter>().mesh; var v = mesh.vertices; var uv = mesh.uv;
                for (int i = 0; i < uv.Length; i++) uv[i] = new Vector2(v[i].x + 0.5f, (v[i].z + 0.5f) * size.z / size.x);
                mesh.uv = uv; go.GetComponent<Renderer>().sharedMaterial = carpet;
            };
            // 0.9.1 (owner): carpet, throne and braziers on the door's axis (was 1.8 m east, a column in the doorway's view).
            float x = p.x, g = 0.06f;
            rug("Audience hall carpet", new Vector3(x, g + 0.01f, (south + north) / 2 - 0.6f), new Vector3(1.8f, 0.02f, north - south - 2.6f));
            var throne = DungeonArt.Throne("Lord's throne", transform, true);
            throne.transform.localPosition = new Vector3(x, g, north - 1.15f); throne.transform.localRotation = Quaternion.Euler(0, 180, 0);
            // Night to day, through the first stair landing and between the audience hall columns.
            NobleRoute = new[]
            {
                new Vector3(x - 1.45f, KeepLevel(1), north - 0.55f),
                new Vector3(KeepFoot.x, KeepLevel(1), north - 0.48f),
                new Vector3(KeepFoot.x, KeepLevel(1), north - 0.9f),
                KeepFoot,
                new Vector3(KeepFoot.x, g, south + 0.53f),
                new Vector3(x - 2.75f, g, south + 0.53f),
                new Vector3(x - 2.75f, g, south + 6.75f),
                new Vector3(x, g, south + 6.75f),
                throne.transform.localPosition + Vector3.back * 1.2f,
            };
            foreach (float side in new[] { -1f, 1f }) PlaceFlat("Audience hall brazier", 210, 0, new Vector3(x + side * 1.9f, g + 0.2f, north - 1.3f), transform);
            foreach (float dx in new[] { -1.7f, 1.7f })
                for (int i = 0; i < 3; i++)
                    Box("Audience hall column", new Vector3(x + dx, 2.3f, south + 2.4f + i * 2.9f), new Vector3(0.55f, 4.5f, 0.55f), 6);
            Flats(new Vector3(p.x, g, p.z), "Audience hall", new[] { new Vector4(210, 21, 5.0f, -4.9f), new Vector4(210, 21, -3.4f, 4.9f), new Vector4(205, 44, 5.0f, 4.9f) });
            // Two Vocco soldiers stand guard either side of the keep door, outside, backs to the wall, facing out (0.9.1, owner):
            // the wall's outer face is 0.7 m beyond `south`; half a body clear of it.
            foreach (float side in new[] { -1f, 1f }) GuardPosts.Add(new Vector4(p.x + side * 2.7f, 0.06f, south - 0.7f - 0.45f, 180));
            float y1 = KeepLevel(1);
            rug("Banquet hall carpet", new Vector3(x, y1 + 0.01f, p.z), new Vector3(3.6f, 0.02f, 7.2f));
            var table = Dining("Banquet hall", new Vector3(x, y1, p.z), 5.4f, false, 2);
            float top = table.GetComponent<Renderer>().bounds.max.y - transform.position.y;
            Flats(new Vector3(x, top, p.z), "Banquet", new[] { new Vector4(211, 31, 0, -1.8f), new Vector4(211, 40, 0, -0.6f), new Vector4(210, 5, 0, 0.6f), new Vector4(211, 40, 0, 1.8f) });
            PlaceModel("Banquet hall cupboard", 41003, new Vector3(east - 0.85f, y1, north - 0.95f), 1.55f, 180, transform);
            Flats(new Vector3(p.x, y1, p.z), "Banquet hall", new[] { new Vector4(205, 0, 5.0f, -4.9f), new Vector4(210, 21, 5.0f, 0.0f), new Vector4(205, 18, -1.5f, 4.8f) });
            float y2 = KeepLevel(2);
            rug("Bedchamber rug", new Vector3(p.x + 2.4f, y2 + 0.01f, p.z), new Vector3(4.2f, 0.02f, 5.0f));
            GreatBed(new Vector3(p.x + 3.1f, y2, p.z + 3.3f));
            PlaceModel("Bedchamber wardrobe", 41003, new Vector3(east - 0.85f, y2, south + 1.1f), 1.55f, 270, transform);
            Dining("Bedchamber writing", new Vector3(p.x + 0.4f, y2, p.z - 3.0f), 1.6f, true, 1);
            Flats(new Vector3(p.x, y2, p.z), "Bedchamber", new[] { new Vector4(210, 5, 0.4f, -3.0f), new Vector4(210, 21, 5.0f, 0.4f), new Vector4(205, 44, 5.0f, -2.0f), new Vector4(209, 0, -1.4f, -4.8f) });
        }
    }

    // Tolls the hour (1-12 strokes) when the game clock passes the start of an hour.
    public class FortBellClock : MonoBehaviour
    {
        public DungeonBell Bell;
        int hour = -1;
        void Update()
        {
            if (Bell == null || !GameManager.HasInstance || GameManager.IsGamePaused) return;
            int now = DaggerfallUnity.Instance.WorldTime.Now.Hour;
            if (hour >= 0 && now != hour) Bell.Ring(now % 12 == 0 ? 12 : now % 12);
            hour = now;
        }
    }
}
