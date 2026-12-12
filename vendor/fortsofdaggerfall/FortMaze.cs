using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 (owner): Fort Karis's garden maze, outside the walls behind the fort. A 9 x 9 hedge maze (cells 1.9 m, hedges 2.4 m
    // high), carved by a seeded backtracker from the entrance on the fort side; its middle 3 x 3 cells are an open lawn with a
    // gazebo and a cache chest (placed once, FortPopulation.MazeChest).
    public partial class FortLevel
    {
        public Transform Maze { get; private set; }
        Vector3 mazeEntranceLocal, mazeLawnLocal;   // in the maze root's own space (it is grounded later)
        public Vector3 MazeEntrance { get { return Maze.TransformPoint(mazeEntranceLocal); } }
        public Vector3 MazeLawn { get { return Maze.TransformPoint(mazeLawnLocal); } }
        Vector3 mazeChestLocal = new Vector3(float.NaN, 0, 0);
        const int MazeCells = 9; const float MazeCell = 1.9f, HedgeHeight = 2.4f, HedgeThick = 0.5f;
        // Owner (2026-11-16): the maze lies inside Fort Karis's walls - a walled garden behind the town, reached through a doorway
        // in the back curtain. The doorway's wall cells open before the curtain is built (PlanKarisGarden); the garden's own walls
        // (the curtain's height, merlons) close round the maze on its other three sides and join the town wall.
        bool karisGarden; bool karisMerlon;   // karisSite lives in FortAtmosphere.cs beside WallSite: Mono crashed on it here
        public bool KarisGardenWalled { get; private set; }
        const float GardenMargin = 1.6f;
        void PlanKarisGarden()
        {
            if (Plan.Special != "Karen") return;
            var gate = Plan.Buildings.Single(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            var rotation = Quaternion.Euler(0, gate.Yaw, 0); bool turned = gate.Yaw % 180 != 0;
            Courtyard = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f) + rotation * Vector3.forward * ((turned ? gate.Width : gate.Depth) * S / 2 + 3);
            InsideWalls(Courtyard);
            Vector3 back = -GateOutward();
            var site = WallSites().Where(s => Vector3.Dot(new Vector3(s.Out.x, 0, s.Out.y), back) > 0.7f)
                .OrderBy(s => Mathf.Abs(Vector3.Dot(SiteCentre(s), Vector3.Cross(Vector3.up, back)))).ToList();   // no Cast<WallSite?>: crashed Mono
            if (site.Count == 0)
            {
                // Karis's back curtain is the blueprint's last row, where WallSites finds no open cell beyond: take its cell on the
                // centre line (the land past the blueprint edge is open ground).
                var o = new Vector2Int(Mathf.RoundToInt(back.x), Mathf.RoundToInt(back.z));
                System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
                var c = new Vector2Int(Plan.Width / 2, Plan.Depth / 2);
                while (kind(c.x, c.y) >= 0 && !(kind(c.x, c.y) >= 10 && kind(c.x, c.y) <= 13)) c += o;
                int k0 = kind(c.x, c.y);
                if (k0 < 10) { Debug.LogWarning("[Forts] Karis: no back wall stretch for the garden doorway"); return; }
                int t = 1; while (t < 3 && kind(c.x + o.x * t, c.y + o.y * t) == k0) t++;
                site.Add(new WallSite { Cell = c, Out = o, Thick = t, Top = k0 == 11 || k0 == 13 ? 3.5f : 6.0f });
            }
            karisSite = site[0]; var oc = OuterCell(karisSite); int k = Plan.Cells[oc.y * Plan.Width + oc.x]; karisMerlon = k == 12 || k == 13;
            Open(karisSite); karisGarden = true;
        }
        // Fort-local box of the walled garden (kept clear of other outside dressing).
        public bool InKarisGarden(Vector3 local)
        {
            if (!karisGarden) return false;
            Vector3 dir = new Vector3(karisSite.Out.x, 0, karisSite.Out.y), side = Vector3.Cross(Vector3.up, dir), d = local - SiteCentre(karisSite);
            float half = MazeCells * MazeCell / 2 + GardenMargin + 3;
            float out_ = Vector3.Dot(d, dir), lat = Vector3.Dot(d, side);
            return out_ > -1 && out_ < S * karisSite.Thick + half * 2 + 4 && Mathf.Abs(lat) < half + 1;
        }
        void KarenMaze()
        {
            float half = MazeCells * MazeCell / 2;
            Vector3 behind = -GateOutward(), centre = Vector3.zero; bool found = false;
            if (karisGarden)
            {
                behind = new Vector3(karisSite.Out.x, 0, karisSite.Out.y);
                centre = SiteCentre(karisSite) + behind * (S * karisSite.Thick / 2 + GardenMargin + half + 0.3f);
                found = true;
            }
            else foreach (float turn in new[] { 0f, 90f, -90f, 45f, -45f, 180f })
            {
                Vector3 dir = Quaternion.Euler(0, turn, 0) * behind;
                centre = BeyondWalls(dir, half + 4);
                if (OutsideClear(centre, new Vector3(half * 2 + 1, 2.6f, half * 2 + 1))) { behind = dir; found = true; break; }
            }
            if (!found) { Debug.LogWarning("[Forts] Karen: no open ground for the garden maze"); return; }
            // Entrance faces the fort: the maze's local -z points back towards the walls.
            float yaw = Mathf.Atan2(behind.x, behind.z) * Mathf.Rad2Deg;
            var root = Maze = OutsideRoot("Garden maze", centre, yaw);
            var hedge = DungeonArt.Material(DungeonArt.Hedge()); owned.Add(hedge);
            // Walls between cells: east[x,z] is the wall east of cell (x,z), north[x,z] the wall north of it.
            var east = new bool[MazeCells, MazeCells]; var north = new bool[MazeCells, MazeCells]; var seen = new bool[MazeCells, MazeCells];
            for (int x = 0; x < MazeCells; x++) for (int z = 0; z < MazeCells; z++) east[x, z] = north[x, z] = true;
            System.Func<int, int, bool> lawn = (x, z) => x >= 3 && x <= 5 && z >= 3 && z <= 5;
            var rng = new System.Random(LocationId * 101);
            int entryX = MazeCells / 2;
            var stack = new Stack<Vector2Int>(); stack.Push(new Vector2Int(entryX, 0)); seen[entryX, 0] = true;
            while (stack.Count > 0)
            {
                var c = stack.Peek();
                var next = new[] { new Vector2Int(1, 0), new Vector2Int(-1, 0), new Vector2Int(0, 1), new Vector2Int(0, -1) }
                    .Select(d => c + d).Where(n => n.x >= 0 && n.y >= 0 && n.x < MazeCells && n.y < MazeCells && !seen[n.x, n.y] && !lawn(n.x, n.y)).OrderBy(n => rng.Next()).ToList();
                if (next.Count == 0) { stack.Pop(); continue; }
                var n0 = next[0]; seen[n0.x, n0.y] = true; stack.Push(n0);
                if (n0.x != c.x) east[Mathf.Min(n0.x, c.x), c.y] = false; else north[c.x, Mathf.Min(n0.y, c.y)] = false;
            }
            // The lawn: open inside, one way in from the maze (a seeded side), hedged round the rest.
            for (int x = 3; x <= 5; x++) for (int z = 3; z <= 5; z++) { if (x < 5) east[x, z] = false; if (z < 5) north[x, z] = false; }
            int door = rng.Next(4);
            if (door == 0) north[4, 2] = false; else if (door == 1) north[4, 5] = false; else if (door == 2) east[2, 4] = false; else east[5, 4] = false;
            System.Func<int, int, Vector3> at = (x, z) => new Vector3((x + 0.5f) * MazeCell - half, 0, (z + 0.5f) * MazeCell - half);
            System.Action<Vector3, Vector3> wall = (c, size) => Box("Garden hedge", c + Vector3.up * (HedgeHeight / 2), size, 2, root).GetComponent<Renderer>().sharedMaterial = hedge;
            // Outer hedge with the entrance gap on the fort side (the z = 0 row's south edge).
            for (int x = 0; x < MazeCells; x++)
            {
                if (x != entryX) wall(new Vector3(at(x, 0).x, 0, -half), new Vector3(MazeCell + HedgeThick, HedgeHeight, HedgeThick));
                wall(new Vector3(at(x, 0).x, 0, half), new Vector3(MazeCell + HedgeThick, HedgeHeight, HedgeThick));
            }
            for (int z = 0; z < MazeCells; z++)
            {
                wall(new Vector3(-half, 0, at(0, z).z), new Vector3(HedgeThick, HedgeHeight, MazeCell + HedgeThick));
                wall(new Vector3(half, 0, at(0, z).z), new Vector3(HedgeThick, HedgeHeight, MazeCell + HedgeThick));
            }
            for (int x = 0; x < MazeCells; x++)
                for (int z = 0; z < MazeCells; z++)
                {
                    if (x < MazeCells - 1 && east[x, z]) wall(at(x, z) + Vector3.right * (MazeCell / 2), new Vector3(HedgeThick, HedgeHeight, MazeCell + HedgeThick));
                    if (z < MazeCells - 1 && north[x, z]) wall(at(x, z) + Vector3.forward * (MazeCell / 2), new Vector3(MazeCell + HedgeThick, HedgeHeight, HedgeThick));
                }
            mazeEntranceLocal = new Vector3(at(entryX, 0).x, 0, -half - 1.2f);
            mazeLawnLocal = at(4, 4);
            // The gazebo on the lawn: six posts, a hexagonal floor, a pink cone roof on gold posts, a bench.
            Vector3 g = at(4, 4);
            var before = new HashSet<Transform>(transform.Cast<Transform>());
            Prism("Gazebo floor", g, 1.9f, 6, 0, 0, 0.2f, 3, true);
            Prism("Gazebo roof", g, 2.2f, 6, 0, 2.7f, 3.8f, KarenHarling, false, 0, 0.05f);
            for (int i = 0; i < 6; i++) Prism("Gazebo post", Around(g, 1.75f, i * 60, 0), 0.09f, 6, 0, 0.2f, 2.75f, KarenGold, false);
            foreach (Transform t in transform.Cast<Transform>().Where(t => !before.Contains(t)).ToArray()) t.SetParent(root, false);
            Box("Gazebo bench", g + new Vector3(0, 0.45f, 1.0f), new Vector3(1.6f, 0.08f, 0.45f), 2, root);
            mazeChestLocal = g + new Vector3(0, 0.22f, -0.4f);
            if (karisGarden) KarisGardenWalls(root, half);
        }
        // The doorway through the town wall and the garden's curtain (maze-local: -z towards the town wall).
        void KarisGardenWalls(Transform root, float half)
        {
            var site = karisSite; Vector3 dir = new Vector3(site.Out.x, 0, site.Out.y), mid = SiteCentre(site); float deep = S * site.Thick, top = site.Top;
            var turn = Quaternion.LookRotation(dir); const float door = 3.0f;
            Box("Garden doorway lintel", mid + Vector3.up * ((door + top) / 2), new Vector3(S, top - door, deep), 0, null, turn);
            foreach (float side in new[] { -1f, 1f })
                Box("Garden doorway jamb", mid + turn * new Vector3(side * (S / 2 - 0.15f), door / 2 - 0.1f, 0), new Vector3(0.3f, door + 0.2f, deep), 1, null, turn);
            if (karisMerlon) { var oc = OuterCell(site); Box("Curtain merlon", Cell(oc.x + 0.5f, top + 0.55f, oc.y + 0.5f), new Vector3(0.48f, 1.1f, 0.6f)); }
            // Garden curtain: far wall and two side walls running back to the town wall; footings go a metre into the ground.
            float g = half + GardenMargin + S / 2, back = half + GardenMargin + 0.3f + 0.2f;   // back: maze centre to the town wall's outer face
            float h = top + 1;
            System.Action<string, Vector3, Vector3> seg = (n, c, size) =>
            {
                Box(n, c + Vector3.up * (h / 2 - 1), size, 0, root);
                bool alongX = size.x > size.z; float len = alongX ? size.x : size.z;
                for (float u = -len / 2 + 0.45f; u < len / 2 - 0.2f; u += 0.9f)
                    if (((int)((u + len / 2) / 0.9f)) % 2 == 0) Box("Curtain merlon", c + (alongX ? Vector3.right : Vector3.forward) * u + Vector3.up * (top + 0.55f), new Vector3(0.48f, 1.1f, 0.6f), 0, root);
            };
            seg("Garden curtain", new Vector3(0, 0, g), new Vector3(2 * g + S, h, S));
            foreach (float sx in new[] { -1f, 1f }) seg("Garden curtain", new Vector3(sx * g, 0, (g - back) / 2), new Vector3(S, h, g + back + S / 2));
            KarisGardenWalled = true;
        }
        // The gazebo's chest, once, when the maze stands on the ground and the fort is populated.
        bool outsideGrounded;
        void PlaceMazeChest()
        {
            if (Maze == null || float.IsNaN(mazeChestLocal.x) || !Populated || !outsideGrounded) return;
            var state = Host.Population(LocationId);
            if (state.MazeChest) return;
            state.MazeChest = true;
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, Maze.TransformPoint(mazeChestLocal), transform,
                205, 21, DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior; loot.customDrop = true; loot.name = "Garden maze chest";
            var rng = new System.Random(LocationId * 7);
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(250 + rng.Next(250)));
            loot.Items.AddItem(ItemBuilder.CreateRandomJewellery());
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomPotion());
        }
    }
}
