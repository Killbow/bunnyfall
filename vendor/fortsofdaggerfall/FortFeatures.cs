using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;

namespace FortsOfDaggerfall
{
    // Moats (AIV cell 20), talkable townsfolk and the keep cellar entrance to the fort's underground dungeon.
    public partial class FortLevel
    {
        public const int MoatCell = 20;
        Transform moat, moatCover;
        Mesh moatMesh, moatCoverMesh;
        // 0.18.0 (owner): moats like the canals of Arena in Daggerfall's towns. No stone banks: the water lies half a metre below
        // the ground behind straight soil banks. DFU's terrain lattice (6.4 m) is far coarser than the moat cells (1.8 m), so the
        // terrain is dug deep under and around the moat (DigMoat), the water is a walkable surface (as Arena's canal water is),
        // and the dry ground the digging took away is laid back level with the local ground texture (CoverMoat).
        const float MoatWater = -0.5f, MoatDig = 1.3f, MoatBankTop = -0.03f;
        float moatGround = -0.05f;   // fort-local height of the undug ground, measured by DigMoat
        readonly List<Vector3> moatCorners = new List<Vector3>();
        int mapId, locationIndex;
        public int MoatCells { get; private set; }
        public GameObject CellarDoor { get; private set; }

        bool OnCauseway(Vector3 p)
        {
            foreach (var path in Plan.Paths)
                if (SegmentDistance(p, path.Start, path.End) <= path.Width / 2 + 0.6f) return true;
            // The main gate approach always stays dry, including the travel arrival point.
            return SegmentDistance(p, Arrival, Courtyard) <= 2.4f;
        }
        static float SegmentDistance(Vector3 p, Vector3 a, Vector3 b)
        {
            Vector2 q = new Vector2(p.x, p.z), s = new Vector2(a.x, a.z), e = new Vector2(b.x, b.z), d = e - s;
            float t = d.sqrMagnitude < 1e-6f ? 0 : Mathf.Clamp01(Vector2.Dot(q - s, d) / d.sqrMagnitude);
            return (q - s - d * t).magnitude;
        }

        bool[] wet;
        public Vector3 FirstMoatPoint()
        {
            // 1.0.4: open water first - a cell whose eight neighbours are moat too (an edge cell can drop the swimmer on the bank).
            int w = Plan.Width, first = -1;
            for (int i = 0; wet != null && i < wet.Length; i++)
            {
                if (!wet[i]) continue;
                if (first < 0) first = i;
                int x = i % w, z = i / w; bool open = x > 0 && x < w - 1;
                for (int dz = -1; open && dz <= 1; dz++) for (int dx = -1; open && dx <= 1; dx++) { int j = i + dz * w + dx; open = j >= 0 && j < wet.Length && wet[j]; }
                if (open) return transform.TransformPoint(Cell(x + 0.5f, 0, z + 0.5f));
            }
            return first < 0 ? Vector3.zero : transform.TransformPoint(Cell(first % w + 0.5f, 0, first / w + 0.5f));
        }
        public bool IsMoat(Vector3 world)
        {
            if (wet == null) return false;
            var p = transform.InverseTransformPoint(world);
            int x = Mathf.FloorToInt((p.x + HalfX) / S), z = Mathf.FloorToInt((p.z + HalfZ) / S);
            return x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth && wet[z * Plan.Width + x];
        }
        // Water surface with stone banks; FortMoatSwim gives the player DFU's native outdoor swimming inside it.
        void BuildMoat()
        {
            wet = new bool[Plan.Width * Plan.Depth];
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                    if (Plan.Cells[z * Plan.Width + x] == MoatCell && !OnCauseway(Cell(x + 0.5f, 0, z + 0.5f)))
                    { wet[z * Plan.Width + x] = true; MoatCells++; }
            if (MoatCells == 0) return;
            moat = new GameObject("Fort moat").transform; moat.SetParent(transform, false);
            movingGeometry.Add(moat); // kept out of the static masonry batch so it can follow the terrain
            var tris = new List<int>(); var uvs = new List<Vector2>();
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!wet[z * Plan.Width + x]) continue;
                    int start = moatCorners.Count;
                    foreach (var c in new[] { new Vector2(0, 0), new Vector2(0, 1), new Vector2(1, 1), new Vector2(1, 0) })
                    {
                        var p = Cell(x + c.x, 0, z + c.y); moatCorners.Add(p); uvs.Add(new Vector2(p.x / 6.4f, p.z / 6.4f));   // one water tile per 6.4 m, like DFU terrain
                    }
                    tris.AddRange(new[] { start, start + 1, start + 2, start, start + 2, start + 3 });
                }
            moatMesh = MoatMesh("Moat water", MoatWater, uvs, tris);
            // The climate's own water tile, as on DFU's lakes and Arena in Daggerfall's canals; it carries the swimmer.
            var surface = MoatRenderer("Moat water", moatMesh, Surface(7));
            surface.AddComponent<MeshCollider>().sharedMesh = moatMesh;
            // DFU swims only when a 2 m ray down from the player hits the terrain itself: the surface carries the player but is on
            // Ignore Raycast, so that ray passes through it to the dug terrain (kept within reach by MoatDig).
            surface.layer = 2;
            moat.gameObject.AddComponent<FortMoatSwim>().Level = this;
            NaturalGround();   // the cover over dug dry ground takes the local ground texture (set by DressExterior)
            // Straight banks: soil faces down from the ground to below the water, or the wall's masonry carried down where a fort
            // wall or tower stands at the water's edge.
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!wet[z * Plan.Width + x]) continue;
                    foreach (var n in new[] { new Vector2Int(1, 0), new Vector2Int(-1, 0), new Vector2Int(0, 1), new Vector2Int(0, -1) })
                    {
                        int nx = x + n.x, nz = z + n.y;
                        bool inside = nx >= 0 && nz >= 0 && nx < Plan.Width && nz < Plan.Depth;
                        if (inside && wet[nz * Plan.Width + nx]) continue;
                        int kind = inside ? Plan.Cells[nz * Plan.Width + nx] : 0;
                        bool wall = (kind >= 10 && kind <= 13) || (kind >= 30 && kind <= 43);
                        float top = wall ? -0.1f : MoatBankTop, bottom = MoatWater - 0.3f, thick = wall ? 0.2f : 0.04f;
                        var edge = Cell(x + 0.5f + n.x * 0.5f, (top + bottom) / 2, z + 0.5f + n.y * 0.5f) + new Vector3(n.x, 0, n.y) * thick / 2;
                        var face = Box(wall ? "Moat wall footing" : "Moat soil bank", edge,
                            n.x != 0 ? new Vector3(thick, top - bottom, S) : new Vector3(S, top - bottom, thick), wall ? 0 : 8, moat);
                        face.GetComponent<Collider>().enabled = false;
                    }
                }
        }
        // Dig the terrain under the moat (0.18.0): every corner of each 6.4 m terrain square that holds moat sinks MoatDig below the
        // flattened ground, so the bed under the water is level and never pokes through, and stays within DFU's 2 m swim ray.
        // min() keeps it repeatable when DFU re-streams the tile.
        // 1.0.8 fix (owner, Fort Nizwar "a large flat plain resting atop a hill"): the ground cover goes only where the dig lowered the
        // terrain. Lower than the fort alone was the old test, and on a raised fort (Mesa, Hill, Ridge, Spire) all the land past the walls
        // is lower: a fort with a spike pit or moat got a flat plate at its own level over the whole 12-cell margin.
        readonly HashSet<int> dugVertices = new HashSet<int>();
        bool OnDugSquare(Terrain ground, Vector3 local)
        {
            var data = ground.terrainData; int res = data.heightmapResolution; Vector3 world = transform.TransformPoint(local), o = ground.transform.position;
            float fj = (world.x - o.x) / data.size.x * (res - 1), fi = (world.z - o.z) / data.size.z * (res - 1);
            int j = Mathf.Clamp((int)fj, 0, res - 2), i = Mathf.Clamp((int)fi, 0, res - 2);
            return dugVertices.Contains(i * res + j) || dugVertices.Contains(i * res + j + 1) || dugVertices.Contains((i + 1) * res + j) || dugVertices.Contains((i + 1) * res + j + 1);
        }
        void DigMoat(Terrain ground)
        {
            dugVertices.Clear();
            if ((moat == null && !pitPlanned) || ground == null || ground.terrainData == null) return;
            var data = ground.terrainData; int res = data.heightmapResolution;
            float[,] h = data.GetHeights(0, 0, res, res);
            Vector3 origin = ground.transform.position, size = data.size, centre = transform.position;
            int ci = Mathf.Clamp(Mathf.RoundToInt((centre.z - origin.z) / size.z * (res - 1)), 0, res - 1), cj = Mathf.Clamp(Mathf.RoundToInt((centre.x - origin.x) / size.x * (res - 1)), 0, res - 1);
            float flat = h[ci, cj], step = size.x / (res - 1), reach = Mathf.Max(HalfX, HalfZ) * 1.5f + 8; bool changed = false;   // the fort's own ground (off-centre city forts)
            moatGround = transform.InverseTransformPoint(new Vector3(centre.x, flat * size.y + origin.y, centre.z)).y;
            for (int i = 0; i < res; i++)
                for (int j = 0; j < res; j++)
                {
                    float wx = origin.x + j * step, wz = origin.z + i * step;
                    if (Mathf.Abs(wx - centre.x) > reach || Mathf.Abs(wz - centre.z) > reach) continue;
                    int wetSamples = 0, pitSamples = 0;
                    for (int a = -3; a <= 3; a++)
                        for (int b = -3; b <= 3; b++)
                        {
                            var sample = new Vector3(wx + a / 3f * step * 0.98f, centre.y, wz + b / 3f * step * 0.98f);
                            if (IsMoat(sample)) wetSamples++;
                        }
                    // 0.19.0 spike pit (FortOutside.cs): one 1.8 m cell, finer than the samples (2.1 m apart) - every vertex of a terrain
                    // square that overlaps the cell is dug, deeper than a moat (it lies far from any).
                    if (pitPlanned)
                    {
                        var local = transform.InverseTransformPoint(new Vector3(wx, centre.y, wz)); var pc = PitCentre;
                        if (Mathf.Abs(local.x - pc.x) < step + S / 2 && Mathf.Abs(local.z - pc.z) < step + S / 2) pitSamples++;
                    }
                    if (wetSamples + pitSamples == 0) continue;
                    dugVertices.Add(i * res + j);
                    float target = flat - (pitSamples > 0 ? PitDig : MoatDig) / size.y;
                    if (h[i, j] > target + 1e-6f) { h[i, j] = target; changed = true; }
                }
            if (!changed) return;
            data.SetHeights(0, 0, h);
            var dfTerrain = ground.GetComponent<DaggerfallTerrain>();
            float[,] samples = dfTerrain != null ? dfTerrain.MapData.heightmapSamples : null;
            if (samples != null && samples.GetLength(0) == res && samples.GetLength(1) == res)
                for (int i = 0; i < res; i++) for (int j = 0; j < res; j++) samples[i, j] = Mathf.Min(samples[i, j], h[i, j]);
        }
        // Lay the dry ground the digging took away back at its own height, cell by cell (moat cells stay open), with a collider.
        void CoverMoat(Terrain ground)
        {
            if ((moat == null && !pitPlanned) || ground == null) return;
            if (moatCover != null) { Destroy(moatCover.gameObject); owned.Remove(moatCoverMesh); Destroy(moatCoverMesh); moatCover = null; }
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var tris = new List<int>();
            float y = moatGround + 0.008f;
            // 1.0.5 (owner): 12 cells out (was 6) - a spike pit or moat near the plan's edge digs whole 6.4 m terrain squares, which
            // reached past the old margin and left an open trench with a see-through edge.
            for (int z = -12; z < Plan.Depth + 12; z++)
                for (int x = -12; x < Plan.Width + 12; x++)
                {
                    bool inside = x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth;
                    if (inside && wet[z * Plan.Width + x]) continue;
                    if (pitPlanned && x == pitCell.x && z == pitCell.y) continue;   // the spike pit's tile covers its own cell
                    bool dug = false;
                    foreach (var c in new[] { new Vector2(0, 0), new Vector2(0, 1), new Vector2(1, 1), new Vector2(1, 0), new Vector2(0.5f, 0.5f) })
                        if (TerrainY(ground, Cell(x + c.x, 0, z + c.y)) < moatGround - 0.01f && OnDugSquare(ground, Cell(x + c.x, 0, z + c.y))) { dug = true; break; }
                    if (!dug) continue;
                    int k = v.Count;
                    foreach (var c in new[] { new Vector2(0, 0), new Vector2(0, 1), new Vector2(1, 1), new Vector2(1, 0) })
                    { var p = Cell(x + c.x, y, z + c.y); v.Add(p); uv.Add(new Vector2(p.x / 6.4f, p.z / 6.4f)); }
                    tris.AddRange(new[] { k, k + 1, k + 2, k, k + 2, k + 3 });
                }
            if (v.Count == 0) return;
            moatCoverMesh = new Mesh { name = "Moat ground cover", indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 };
            moatCoverMesh.SetVertices(v); moatCoverMesh.SetUVs(0, uv); moatCoverMesh.SetTriangles(tris, 0);
            moatCoverMesh.RecalculateNormals(); moatCoverMesh.RecalculateBounds(); owned.Add(moatCoverMesh);
            var go = MoatRenderer("Moat ground cover", moatCoverMesh, NaturalGround());
            go.AddComponent<MeshCollider>().sharedMesh = moatCoverMesh; moatCover = go.transform;
            Physics.SyncTransforms();
        }
        // Undug ground height for things placed on the terrain near a moat (scenery), in world space.
        internal float MoatGroundWorldY(Vector3 world, float terrainY)
        {
            if ((moat == null && !pitPlanned) || IsMoat(world) || InPit(world)) return terrainY;
            return Mathf.Max(terrainY, transform.TransformPoint(new Vector3(0, moatGround, 0)).y);
        }
        float TerrainY(Terrain ground, Vector3 local)
        {
            var world = transform.TransformPoint(local);
            world.y = ground.SampleHeight(world) + ground.transform.position.y;
            return transform.InverseTransformPoint(world).y;
        }
        internal DaggerfallTerrain ExteriorTerrain { get { return exteriorTerrain; } }
        Mesh MoatMesh(string name, float lift, List<Vector2> uvs, List<int> tris)
        {
            var mesh = new Mesh { name = name };
            mesh.SetVertices(moatCorners.ConvertAll(p => p + Vector3.up * lift)); mesh.SetUVs(0, uvs); mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals(); mesh.RecalculateBounds(); owned.Add(mesh); return mesh;
        }
        GameObject MoatRenderer(string name, Mesh mesh, Material material)
        {
            var go = new GameObject(name); go.transform.SetParent(moat != null ? moat : transform, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh; go.AddComponent<MeshRenderer>().sharedMaterial = material;
            if (moat == null) movingGeometry.Add(go.transform);
            return go;
        }
        // Exterior NPC billboards use DFU's own layout path, so they greet, gossip and take quests like town flats.
        DFBlock.RmbBlockFlatObjectRecord TalkerRecord(int archive, int record, int faction, int index)
        {
            return new DFBlock.RmbBlockFlatObjectRecord
            {
                XPos = 900000 + LocationId % 1000 * 100 + index, YPos = 77, ZPos = LocationId,
                TextureArchive = archive, TextureRecord = record,
                FactionID = (short)faction, Flags = 0, Position = LocationId * 1000L + index
            };
        }

        void MakeTalkable(GameObject prop, FortDecoration item, int index)
        {
            var record = TalkerRecord(item.Archive, item.Record, item.Faction, index);
            var billboard = prop.GetComponent<Billboard>();
            if (billboard != null) billboard.SetRMBPeopleData(item.Faction, 0, record.Position);
            if (item.Faction == FortStallKeeper.Merchants)
            {
                // Keep the NPC data off the billboard hit target so the outdoor service handles the click.
                var data = new GameObject("Stall keeper data"); data.transform.SetParent(prop.transform, false);
                var npc = data.AddComponent<StaticNPC>(); npc.SetLayoutData(record, mapId, locationIndex);
                prop.AddComponent<FortStallKeeper>().Npc = npc;
            }
            else prop.AddComponent<StaticNPC>().SetLayoutData(record, mapId, locationIndex);
            QuestMachine.Instance.SetupIndividualStaticNPC(prop, item.Faction);
            // Vanilla people flats get DFU's trigger collider; mod flats (DET) may not, and talking needs one to hit.
            if (prop.GetComponent<Collider>() == null) prop.AddComponent<BoxCollider>().isTrigger = true;
            foreach (var collider in prop.GetComponentsInChildren<Collider>()) collider.enabled = true;
        }

        Vector3 nobleStairFoot;
        internal Vector3[] NobleRoute { get; private set; }
        internal static bool NobleDaytime
        {
            get
            {
                int hour = DaggerfallUnity.Instance.WorldTime.Now.Hour;
                return hour >= 7 && hour < 20;
            }
        }

        void FindKeepNobleSpot()
        {
            if (NobleRoute != null) return;
            var keep = Plan.Buildings.Single(b => b.Kind == 38);
            Vector3 centre = Cell(keep.X + keep.Width / 2f, KeepTop.y, keep.Z + keep.Depth / 2f);
            var route = new List<Vector3>();
            if (Plan.KeepStyle == "RoundDonjon")
            {
                var tower = HollowSpecs.Last();
                float lower = tower.Levels[tower.Levels.Length - 2] * 360 / SpiralTurnHeight;
                float upper = tower.Levels.Last() * 360 / SpiralTurnHeight;
                float inner = tower.Radius - HollowWall - SpiralWidth;
                route.Add(Around(tower.Centre, Mathf.Max(0, inner - 1), tower.DoorAngle + 40 + lower,
                    tower.Base + tower.Levels[tower.Levels.Length - 2]));
                for (float angle = lower; angle < upper; angle += 12)
                    route.Add(SpiralPoint(tower, angle));
                route.Add(SpiralPoint(tower, upper));
            }
            else
            {
                Vector3 heading = Vector3.ProjectOnPlane(KeepTop - nobleStairFoot, Vector3.up).normalized;
                if (Plan.Special == "Rosencourt")
                {
                    // The corner turrets clip the landings. Stay on the room side of the stair.
                    Vector3 foot = nobleStairFoot + Vector3.right * 0.42f;
                    route.Add(foot - heading * 0.25f);
                    route.Add(foot);
                    route.Add(KeepTop + Vector3.right * 0.32f);
                    route.Add(KeepTop + Vector3.right * 0.32f + heading * 0.22f);
                }
                else
                {
                    route.Add(nobleStairFoot - heading * 0.32f);
                    route.Add(nobleStairFoot);
                    route.Add(KeepTop);
                    route.Add(KeepTop + heading * 0.45f);
                }
                // Cross the roof from the landing before turning toward the post, clear of the stair cheek.
                route.Add(new Vector3(centre.x, KeepTop.y, route.Last().z));
            }
            ExtendNobleNightRoute(route, centre);
            foreach (Vector3 offset in new[] { Vector3.zero, Vector3.back * 2, Vector3.left * 2, Vector3.forward * 2, Vector3.right * 2 })
            {
                Vector3 candidate = transform.TransformPoint(centre + offset);
                RaycastHit floor;
                if (!Physics.Raycast(candidate + Vector3.up * 0.25f, Vector3.down, out floor, 0.42f, ~0, QueryTriggerInteraction.Ignore) ||
                    !floor.transform.IsChildOf(transform) || floor.normal.y < 0.95f ||
                    Physics.CheckCapsule(floor.point + Vector3.up * 0.65f, floor.point + Vector3.up * 1.5f, 0.6f, ~0, QueryTriggerInteraction.Ignore))
                    continue;
                route.Add(transform.InverseTransformPoint(floor.point));
                NobleRoute = route.ToArray();
                return;
            }
            Debug.LogWarning("[Forts] No clear rooftop spot for the noble at " + name);
        }

        void ExtendNobleNightRoute(List<Vector3> route, Vector3 centre)
        {
            Vector3 landing = route[0];
            centre.y = landing.y;
            bool round = Plan.KeepStyle == "RoundDonjon";
            foreach (Vector3 offset in new[] { Vector3.zero, Vector3.forward, Vector3.back, Vector3.right, Vector3.left })
            {
                Vector3 post = centre + offset;
                var worldPost = transform.TransformPoint(post);
                RaycastHit floor;
                if (!Physics.Raycast(worldPost + Vector3.up * 0.12f, Vector3.down, out floor, 0.24f, ~0, QueryTriggerInteraction.Ignore) ||
                    !floor.transform.IsChildOf(transform) || floor.normal.y < 0.95f)
                    continue;
                // Cross the stair lanes at the landing. Turn a little earlier if a turret projects into the room.
                Vector3 turn = round ? landing : new Vector3(centre.x, landing.y, landing.z);
                foreach (Vector3 bend in round ? new[] { turn } : new[] { turn, turn + Vector3.left, turn + Vector3.left * 2 })
                {
                    if (!ClearNobleWalk(landing, bend) || !ClearNobleWalk(bend, post)) continue;
                    if (!round) route.Insert(0, bend);
                    route.Insert(0, post);
                    return;
                }
            }
        }

        bool ClearNobleWalk(Vector3 from, Vector3 to)
        {
            Vector3 start = transform.TransformPoint(from);
            Vector3 path = transform.TransformPoint(to) - start;
            return path.sqrMagnitude < 0.0001f || !Physics.CapsuleCast(start + Vector3.up * 0.43f, start + Vector3.up * 1.6f,
                0.35f, path.normalized, path.magnitude, ~0, QueryTriggerInteraction.Ignore);
        }

        void LinkKeepNoble(FortPopulation state)
        {
            if (NobleRoute == null) return;
            bool karen = Plan.Special == "Karen";
            // 0.22.0 main quest endings (FortMainQuest): Karis lives at Fort Vocco after the Vocco ending; after the Karis ending Vocco
            // is locked in his keep tower.
            Vector3 audience = NobleRoute.Last();
            if (FortMainQuest.KarisAway(this))
            {
                var gone = state.Noble == 0 ? null : GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(e => e.LoadID == state.Noble);
                if (gone != null) { SaveLoadManager.DeregisterSerializableGameObject(gone.GetComponent<SerializableEnemy>()); gone.LoadID = 0; gone.gameObject.SetActive(false); Destroy(gone.gameObject); }
                if (state.Noble == 0) state.Noble = 1;   // never placed here again
                return;
            }
            if (FortConquest.Vacant(this)) return;   // 0.23.0: taken, the region's noble not yet come
            var held = FortConquest.Settled(this);
            bool jailed = FortMainQuest.VoccoJailed(this);
            if (jailed) NobleRoute = new[] { TowerChestSpot.Value + new Vector3(1.1f, 0, 0), TowerChestSpot.Value + new Vector3(-1.1f, 0, 0) };
            // Fort Vocco keeps a lord (owner: a palace lord comes later).
            // 0.19.0 (owner): the guild forts' own nobles, a Master Wizard (Mages Guild) and a Champion (Fighters Guild).
            bool guild = FortSoldierRegistry.GuildNoblesReady;
            int kind = karen ? FortSoldierRegistry.LadyKarenId : guild && Plan.Special == "MagesRetreat" ? FortSoldierRegistry.WizardNobleId :
                guild && Plan.Special == "FightersRetreat" ? FortSoldierRegistry.ChampionNobleId : Plan.Special == "Civita" ? FortSoldierRegistry.VoccoNobleId :
                FortSoldierRegistry.NobleFor(LocationId, false, !string.IsNullOrEmpty(Plan.DesertPalette));   // 0.20.0: Hammerfell's own nobles
            if (held != null) kind = FortConquest.NobleKind(this, held);   // 0.23.0: a noble of the region that holds it
            bool female = FortSoldierRegistry.IsFemale(kind);
            var gender = female ? MobileGender.Female : MobileGender.Male;
            GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            var post = NobleDaytime ? NobleRoute.Last() : NobleRoute[0];
            // 1.0.2 (owner playtest): a noble whose saved actor is gone from the fort's record (it came back empty) is placed again,
            // unless the record shows him dead.
            if (state.Noble > 1 && !GetComponentsInChildren<DaggerfallEnemy>(true).Any(e => e.LoadID == state.Noble) &&
                !(state.Enemies ?? new EnemyData_v1[0]).Any(e => e.loadID == state.Noble))
            {
                Debug.LogWarning("[Forts] " + name + ": its noble's record was lost; placing the noble again");
                state.Noble = 0;
            }
            GameObject go;
            if (state.Noble == 0)
            {
                go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind,
                    post + Vector3.up * 1.2f, gender, transform, MobileReactions.Passive);
                var enemy = go.GetComponent<DaggerfallEnemy>();
                enemy.LoadID = state.Noble = DaggerfallUnity.NextUID;
                FortSoldierRegistry.Empower(go, kind);
            }
            else
            {
                var enemy = GetComponentsInChildren<DaggerfallEnemy>().FirstOrDefault(e => e.LoadID == state.Noble);
                if (enemy == null) return;
                go = enemy.gameObject;
                if (enemy.MobileUnit.Enemy.ID != kind && FortSoldierRegistry.IsNoble(enemy.MobileUnit.Enemy.ID))
                {
                    // Keep the existing quest giver's identity and combat state when replacing the placeholder.
                    var serializable = go.GetComponent<SerializableEnemy>();
                    var saved = (EnemyData_v1)serializable.GetSaveData();
                    SaveLoadManager.DeregisterSerializableGameObject(serializable);
                    enemy.LoadID = 0;
                    go.SetActive(false);
                    Destroy(go);
                    saved.careerIndex = kind;
                    saved.mobileGender = gender;
                    saved.careerName = saved.gameObjectName = FortSoldierRegistry.NameOf(kind);
                    go = GameObjectHelper.CreateEnemy(saved.gameObjectName, (MobileTypes)kind,
                        saved.localPosition, gender, transform, saved.isHostile ? MobileReactions.Hostile : MobileReactions.Passive);
                    go.GetComponent<DaggerfallEnemy>().LoadID = saved.loadID;
                    saved.currentMagicka = go.GetComponent<DaggerfallEntityBehaviour>().Entity.MaxMagicka;
                    go.GetComponent<SerializableEnemy>().RestoreSaveData(saved);
                    FortSoldierRegistry.Empower(go, kind);   // a lord replaced by a guild noble
                }
                else FortSoldierRegistry.Empower(go, kind, false);   // restored: level, skills and spells are not saved
            }

            if (jailed) go.transform.position = transform.TransformPoint(post) + Vector3.up * 1.2f;   // he is kept up there
            var walker = go.AddComponent<FortSoldier>();
            walker.NobleFort = this;
            walker.Posted = true;
            walker.PostYaw = transform.eulerAngles.y + (Plan.Special == "Civita" || Plan.Special == "Karen" ? 180 : 0);
            walker.Init(transform.TransformPoint(post));

            var location = GetComponentInParent<DaggerfallLocation>().Summary.LegacyLocation;
            var factions = GameManager.Instance.PlayerEntity.FactionData;
            var court = factions.FindFactions((int)FactionFile.FactionTypes.Courts, (int)FactionFile.SocialGroups.Nobility,
                (int)FactionFile.GuildGroups.Region, location.RegionIndex).FirstOrDefault();
            if (court.id == 0) factions.GetRegionFaction(location.RegionIndex, out court);
            var data = new GameObject("Noble data");
            data.transform.SetParent(go.transform, false);
            var npc = data.AddComponent<StaticNPC>();
            // Talk portrait and voice come from the flat: 183/4 noble-looking man; ladies 183/11 queen (fair) or 183/9 brunette queen (dark).
            int flat = !female || karen ? 4 : kind == 1241 || kind == 1243 || FortSoldierRegistry.HammerfellLadyIds.Contains(kind) ? 9 : kind == 1245 ? 8 : 11;   // 183/8 white-haired queen: the Dark Elf
            npc.SetLayoutData(TalkerRecord(183, flat, court.id, 900), mapId, locationIndex);
            if (female) KarenConversation.SetFemale(npc);
            var noble = go.AddComponent<FortNoble>();
            noble.Npc = npc;
            // 1.0.5 (owner): the Mages Guild and Fighters Guild retreats' masters serve as their guild's quest giver (DFU's guild window:
            // join, quests, ranks), through a second NPC record of the guild hall quest giver's faction. Not once the fort is taken.
            bool mages = Plan.Special == "MagesRetreat", fighters = Plan.Special == "FightersRetreat";
            if ((mages || fighters) && held == null)
            {
                var guildData = new GameObject("Guild master data"); guildData.transform.SetParent(go.transform, false);
                noble.GuildNpc = guildData.AddComponent<StaticNPC>();
                noble.GuildNpc.SetLayoutData(TalkerRecord(183, flat, mages ? (int)DaggerfallWorkshop.Game.Guilds.GuildNpcServices.MG_Quests : (int)DaggerfallWorkshop.Game.Guilds.GuildNpcServices.FG_Quests, 901), mapId, locationIndex);
                if (female) KarenConversation.SetFemale(noble.GuildNpc);
                noble.GuildGroup = mages ? FactionFile.GuildGroups.MagesGuild : FactionFile.GuildGroups.FightersGuild;
                noble.GuildFaction = mages ? (int)FactionFile.FactionIDs.The_Mages_Guild : (int)FactionFile.FactionIDs.The_Fighters_Guild;
            }
            noble.Soldier = walker;
            noble.Title = karen ? "Lady Karis" : held != null ? FortConquest.NobleTitle(this, held, kind) : NobleTitle(LocationId, kind, !string.IsNullOrEmpty(Plan.DesertPalette));
            if (karen) go.AddComponent<LadyKarenMagic>().Init();
            FortMod.Guard("legends noble", () => FortLegends.Figure(LocationId, "noble", noble.Title, noble.GuildNpc != null ? "Guildmaster" : "Noble", noble.GuildNpc != null ? "guild" : "nobility"));
            FortMainQuest.AfterNoble(this, audience);
        }

        // Noble names (owner, 0.16.0): "Lord"/"Lady" and a name from the pool for the noble's people, fixed per fort.
        static readonly string[] HighRockNames = { "Harlow", "Dargelie", "Sutton", "Ashcombe", "Belmont", "Carrowmere", "Dunmore", "Edevane",
            "Fairholt", "Gaudet", "Hargrave", "Lisle", "Montclair", "Northcott", "Orrin", "Pellerin", "Quarrington", "Rosier", "Stanmore",
            "Thorne", "Vauclair", "Wendell", "Yardley", "Aubrecht", "Brisbois", "Corvane", "Valmont", "Greystone", "Marchand", "Tremaine" };
        static readonly string[] HammerfellNames = { "Ahmasi", "Bahrami", "Daraya", "Farzan", "Hazim", "Jarrah", "Kassir", "Mahfouz",
            "Nadir", "Qasimi", "Rashid", "Sahdi", "Tazir", "Yasar", "Zahran", "Ammar", "Haddad", "Karim" };
        static readonly string[] AltmerNames = { "Aranya", "Calindil", "Elianwe", "Faramwe", "Ilmeniel", "Tanaril", "Sinyaramen", "Alwinarwe" };
        // 0.19.0 guild nobles (owner's examples: Master Wizard Garlias, Champion Antonius).
        static readonly string[] WizardNames = { "Garlias", "Thelonius", "Vanus", "Caldaeus", "Oriel", "Mirabel", "Aldric", "Severan" };
        static readonly string[] ChampionNames = { "Antonius", "Marcellus", "Cassius", "Varro", "Septimus", "Brennus", "Galerian", "Tullius" };
        static readonly string[] DunmerNames = { "Llarys", "Dravyne", "Hlervu", "Sadrathi", "Veloren", "Arvel", "Indalen", "Serjo" };
        // 0.20.0 (owner): the Hammerfell nobles carry Redguard given names fitting their gender ("Lord Azad").
        static readonly string[] RedguardLordNames = { "Azad", "Kematu", "Hakeem", "Rashad", "Nazir", "Jahar", "Tariq", "Faruq", "Malik", "Sefir",
            "Idris", "Akhar", "Zahir", "Baram", "Dariun", "Amir", "Hamal", "Kasim" };
        static readonly string[] RedguardLadyNames = { "Saadia", "Iszara", "Nadira", "Amina", "Yasmine", "Zarina", "Laila", "Safiya", "Kalara", "Jamila",
            "Farah", "Tahira", "Shazia", "Inaya", "Rania", "Zahra", "Ayisha", "Malika" };
        internal static string NobleTitle(int locationId, int kind, bool hammerfell)
        {
            if (FortSoldierRegistry.HammerfellLordIds.Contains(kind)) return "Lord " + RedguardLordNames[(locationId * 7) % RedguardLordNames.Length];
            if (FortSoldierRegistry.HammerfellLadyIds.Contains(kind)) return "Lady " + RedguardLadyNames[(locationId * 7) % RedguardLadyNames.Length];
            if (kind == FortSoldierRegistry.WizardNobleId) return "Master Wizard " + WizardNames[(locationId * 7) % WizardNames.Length];
            if (kind == FortSoldierRegistry.ChampionNobleId) return "Champion " + ChampionNames[(locationId * 7) % ChampionNames.Length];
            if (kind == FortSoldierRegistry.VoccoNobleId) return "Duke Vocco";
            var pool = kind == 1244 ? AltmerNames : kind == 1245 ? DunmerNames : hammerfell ? HammerfellNames : HighRockNames;
            return (FortSoldierRegistry.IsFemale(kind) ? "Lady " : "Lord ") + pool[(locationId * 7) % pool.Length];
        }
        // Quests from a fort noble name their questor by the noble's title (DFU's Person would otherwise use the seeded random name).
        static readonly System.Reflection.FieldInfo personName = typeof(Person).GetField("displayName", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);
        internal static void TitleQuestor(Quest quest)
        {
            if (personName == null) return;
            foreach (var noble in FortMod.Enemies<FortNoble>())
                foreach (Person person in quest.GetAllResources(typeof(Person)))
                    if (person.IsQuestor && noble.Npc != null && person.QuestorData.hash == noble.Npc.Data.hash && !string.IsNullOrEmpty(noble.Title))
                        personName.SetValue(person, noble.Title);
        }

        // A trapdoor on the keep floor is the location's dungeon entrance; DFU handles entry, quests and the exit.
        void BuildCellarEntrance(FortBuilding keep)
        {
            if (BuildStyledEntrance(keep)) return;   // 0.20.0: mausoleum, ruined vault or boarded hatch (FortEntrances.cs)
            float w = keep.Width * S, d = keep.Depth * S;
            Vector3 p = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f) + new Vector3(-w / 2 + 4.5f, 0, -d / 2 + 5.1f);
            var root = new GameObject("Cellar entrance"); root.transform.SetParent(transform, false); root.transform.localPosition = p;
            movingGeometry.Add(root.transform);
            Box("Cellar hatch frame", Vector3.up * 0.075f, new Vector3(1.7f, 0.07f, 1.7f), 1, root.transform).GetComponent<Collider>().enabled = false;
            CellarDoor = Box("Cellar trapdoor", Vector3.up * 0.12f, new Vector3(1.3f, 0.06f, 1.3f), 2, root.transform);
            foreach (float dz in new[] { -0.35f, 0.35f })
                Box("Cellar trapdoor strap", new Vector3(0, 0.155f, dz), new Vector3(1.32f, 0.02f, 0.1f), 4, root.transform).GetComponent<Collider>().enabled = false;
            var doors = root.AddComponent<DaggerfallStaticDoors>();
            doors.Doors = new[] { new StaticDoor
            {
                doorType = DoorTypes.DungeonEntrance, buildingMatrix = Matrix4x4.identity, ownerPosition = root.transform.position,
                ownerRotation = root.transform.rotation, centre = Vector3.up * 0.15f, size = new Vector3(1.5f, 0.6f, 1.5f), normal = Vector3.back
            } };
            PlaceFlat("Cellar lantern", 210, 21, p + new Vector3(1.3f, 0, 0.6f), root.transform);
        }
    }

    // DFU swims outdoors when the CPU tilemap entry under the player is water (index 0). While the player is in a
    // moat cell, only that entry is switched to water and restored on leaving; the rendered terrain texture is not
    // touched, so nothing changes visually. shortcut: one 6.4 m tile at a time, enough for a single swimmer.
    public sealed class FortMoatSwim : MonoBehaviour
    {
        public FortLevel Level;
        DaggerfallTerrain terrain;
        int index = -1;
        Color32 original;
        public bool Active { get { return index >= 0; } }
        public int Tile { get { return index; } }
        void Update()
        {
            var gm = GameManager.Instance;
            var player = gm.PlayerObject.transform.position;
            // DFU reads swimming from whichever terrain object streams this map pixel now; pooled objects move between pixels.
            var live = gm.StreamingWorld.GetTerrainFromPixel(Level.MapPixel.x, Level.MapPixel.y);
            DaggerfallTerrain target = live != null ? live.GetComponent<DaggerfallTerrain>() : null;
            int tile = -1;
            if (target != null && target.TileMap != null && target.TileMap.Length == MapsFile.WorldMapTileDim * MapsFile.WorldMapTileDim &&
                !gm.PlayerEnterExit.IsPlayerInside && Level.IsMoat(player))
            {
                Vector3 relative = player - target.transform.position;
                float dim = MapsFile.WorldMapTerrainDim * MeshReader.GlobalScale;
                int x = Mathf.Clamp((int)(MapsFile.WorldMapTileDim * relative.x / dim), 0, MapsFile.WorldMapTileDim - 1);
                int y = Mathf.Clamp((int)(MapsFile.WorldMapTileDim * relative.z / dim), 0, MapsFile.WorldMapTileDim - 1);
                tile = y * MapsFile.WorldMapTileDim + x;
            }
            if (tile == index && target == terrain)
            {
                // Terrain regeneration while swimming rewrites the tile map; keep the fresh tile as the original and flood it again.
                if (terrain.TileMap[tile].r != 0) { original = terrain.TileMap[tile]; terrain.TileMap[tile] = new Color32(0, original.g, original.b, original.a); }
                return;
            }
            Restore();
            if (tile < 0) return;
            terrain = target; index = tile; original = terrain.TileMap[tile];
            terrain.TileMap[tile] = new Color32(0, original.g, original.b, original.a);
        }
        public void Restore()
        {
            if (terrain != null && index >= 0 && terrain.TileMap != null && index < terrain.TileMap.Length &&
                terrain.MapPixelX == Level.MapPixel.x && terrain.MapPixelY == Level.MapPixel.y) terrain.TileMap[index] = original;
            index = -1; terrain = null;
        }
        void OnDisable() { Restore(); }
    }

    // A market stall keeper (0.9.1, owner): the tavern menu without Room (there is no room to rent in the street).
    public class FortStallKeeper : MonoBehaviour, IPlayerActivable
    {
        public const int Merchants = 510;
        public StaticNPC Npc;
        public void Activate(RaycastHit hit)
        {
            if (Npc == null || DaggerfallUI.Instance.FadeBehaviour.FadeInProgress) return;
            if (GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Info) { DaggerfallUI.AddHUDText(Npc.DisplayName); return; }
            if (hit.distance > PlayerActivate.StaticNPCActivationDistance) { DaggerfallUI.SetMidScreenText(TextManager.Instance.GetLocalizedText("youAreTooFarAway")); return; }
            QuestMachine.Instance.LastNPCClicked = Npc;
            DaggerfallUI.UIManager.PushWindow(new FortStallWindow(DaggerfallUI.UIManager, Npc));
        }
    }
    public class FortNoble : MonoBehaviour, IPlayerActivable
    {
        public StaticNPC Npc;
        // 1.0.5: a guild retreat's master: DFU's guild window (GuildNpc's faction is the guild hall quest giver's) instead of the noble menu.
        public StaticNPC GuildNpc; public FactionFile.GuildGroups GuildGroup; public int GuildFaction;
        internal FortSoldier Soldier;
        // "Lord Harlow", "Lady Sutton" (owner, 0.16.0): shown in Info mode, the talk window and the quests this noble gives.
        public string Title;
        // 0.21.0: a noble with no quests answers Get Quest with this line. 0.21.1: a Marshal offers his fort quest
        // (MarshalQuestWindow) and says NoWork only when no fort is left to send the player to.
        public string NoWork;
        public bool Marshal;
        // 0.21.2: the noble last talked to, and when (fort quests that deliver to a fort noble); the fort he holds (null for a Marshal).
        internal static FortNoble LastClicked; internal static float LastClickedAt;
        internal FortLevel Fort { get { return Soldier == null ? null : Soldier.NobleFort; } }

        public void Activate(RaycastHit hit)
        {
            var gm = GameManager.Instance;
            if (Soldier.Hostile || GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0) return;
            var mode = gm.PlayerActivate.CurrentMode;
            if (mode == PlayerActivateModes.Info) { DaggerfallUI.SetMidScreenText(Title); return; }
            if (mode != PlayerActivateModes.Grab && mode != PlayerActivateModes.Talk) return;
            if (hit.distance > PlayerActivate.StaticNPCActivationDistance) { DaggerfallUI.SetMidScreenText(TextManager.Instance.GetLocalizedText("youAreTooFarAway")); return; }
            if (DaggerfallUI.Instance.FadeBehaviour.FadeInProgress) return;

            var quests = QuestMachine.Instance;
            quests.LastNPCClicked = GuildNpc != null ? GuildNpc : Npc;
            LastClicked = this; LastClickedAt = Time.realtimeSinceStartup;   // 0.21.2: dispatches handed to a fort noble (FortDispatchDelivered)
            if (FortMainQuest.TryNoble(this)) return;   // 0.22.0: the main quest is waiting for this noble
            if (FortLevel.TryInvasionReward(this)) return;   // Forts 200: an invaded town's noble pays for its raiders' commander
            if (!answering) StartCoroutine(AfterQuestsAnswer(quests.IsLastNPCClickedAnActiveQuestor()));
        }

        // 1.0.2 (owner playtest): the click above is the quest's click too. DFU's quest machine ticks ten times a second and stops while
        // any window is open, so a talk window opened now would hide the quest's popup until it closed. Give the quests a few ticks:
        // if one answers (a popup), that is the answer; otherwise talk, or the Get Quest / Talk menu.
        bool answering;
        void OnDisable() { answering = false; }   // a stopped coroutine must not leave the noble deaf to clicks

        // 1.0.3 (owner): a Forts noble or Marshal who dies takes his unfinished quests with him (vanilla ones he gave too). The main
        // quest is left alone: its own stops decide what a dead noble means.
        internal static void OnQuestorDeath(object sender, System.EventArgs args)
        {
            var noble = ((EnemyDeath)sender).GetComponent<FortNoble>();
            if (noble != null) FailQuestsOf(noble);
        }
        internal static int FailQuestsOf(FortNoble noble)
        {
            var machine = QuestMachine.Instance; int ended = 0;
            if (noble == null || noble.Npc == null || machine == null) return 0;
            foreach (ulong uid in machine.GetAllActiveQuests())
            {
                var quest = machine.GetQuest(uid);
                if (quest == null || quest.QuestComplete || quest.QuestName.StartsWith("FODMQ")) continue;
                if (!quest.GetAllResources(typeof(Person)).Cast<Person>().Any(p => p.IsQuestor && (machine.IsNPCDataEqual(p.QuestorData, noble.Npc.Data) ||
                    noble.GuildNpc != null && machine.IsNPCDataEqual(p.QuestorData, noble.GuildNpc.Data)))) continue;
                DaggerfallUI.AddHUDText(noble.Title + " is dead: \"" + quest.DisplayName + "\" has failed.", 5);
                Debug.Log("[Forts] Questor " + noble.Title + " died: quest " + quest.QuestName + " ended");
                quest.EndQuest(); ended++;
            }
            return ended;
        }
        System.Collections.IEnumerator AfterQuestsAnswer(bool questor)
        {
            answering = true;
            var ui = DaggerfallUI.UIManager;
            for (float until = Time.realtimeSinceStartup + 0.35f; Time.realtimeSinceStartup < until; )
            {
                yield return null;
                if (ui.TopWindow != DaggerfallUI.Instance.DaggerfallHUD) { answering = false; yield break; }
            }
            answering = false;
            if (questor) { Talk(); yield break; }
            if (GuildNpc != null)
            {
                ui.PushWindow(UIWindowFactory.GetInstanceWithArgs(UIWindowType.GuildServicePopup, new object[] { ui, GuildNpc, GuildGroup, GuildFaction }));
                yield break;
            }
            Menu();
        }
        void Menu()
        {
            var ui = DaggerfallUI.UIManager;
            var menu = new DaggerfallListPickerWindow(ui);
            menu.ListBox.AddItem("Get Quest");
            menu.ListBox.AddItem("Talk");
            menu.OnItemPicked += (index, text) =>
            {
                menu.CloseWindow();
                if (index == 0 && Marshal) ui.PushWindow(new MarshalQuestWindow(ui, Npc.Data, NoWork));
                else if (index == 0 && Soldier.Kind == FortSoldierRegistry.VoccoNobleId) FortMainQuest.VoccoGetQuest(ui, this);
                else if (index == 0 && NoWork != null) FortText.Box(NoWork);
                else if (index == 0)
                {
                    FortQuestPools.Refresh();   // 1.0.3: the rows were last set in some building elsewhere; now they skip this fort
                    ui.PushWindow(new DaggerfallQuestOfferWindow(ui, Npc.Data, FactionFile.SocialGroups.Nobility, false));
                }
                if (index == 1) Talk();
            };
            ui.PushWindow(menu);
        }

        // 0.18.0 (owner: the click on entering the talk screen sounded like several at once): open the window one frame after the
        // picker's mouse click, so that click cannot also press the talk window's buttons (each plays DFU's click sound).
        void Talk() { StartCoroutine(OpenTalk()); }
        System.Collections.IEnumerator OpenTalk()
        {
            yield return null;
            GameManager.Instance.TalkManager.TalkToStaticNPC(Npc, false);
            KarenConversation.Show(Title, Soldier.Kind);
        }
    }

    public class FortStallWindow : DaggerfallTavernWindow
    {
        const int Rows = 9;   // one menu row of TVRN00I0 (130x44 classic pixels)
        public FortStallWindow(IUserInterfaceManager ui, StaticNPC npc) : base(ui, npc)
        {
            // A street stall: tavern prices of an average house, never the last building's data.
            buildingData = new PlayerGPS.DiscoveredBuilding { buildingType = DFLocation.BuildingTypes.Tavern, quality = 10, displayName = npc.DisplayName };
            talkButtonRect.y -= Rows; foodButtonRect.y -= Rows; exitButtonRect.y -= Rows;
        }
        static Texture2D crop, cropSource;
        protected override void Setup()
        {
            base.Setup();
            mainPanel.Components.Remove(roomButton); roomButton.Enabled = false;
            // The menu picture without its ROOM row: the top border, then everything below that row.
            var t = baseTexture; if (t == null || !t.isReadable) return;
            float scale = t.height / 44f; int cut = Mathf.RoundToInt(Rows * scale), keep = Mathf.RoundToInt(5 * scale);
            // One crop per menu picture, reused by every stall window (a new one each time leaked a texture per visit).
            if (crop == null || cropSource != t)
            {
                if (crop != null) UnityEngine.Object.Destroy(crop);
                crop = new Texture2D(t.width, t.height - cut, TextureFormat.ARGB32, false) { filterMode = t.filterMode };
                crop.SetPixels(0, 0, t.width, t.height - cut - keep, t.GetPixels(0, 0, t.width, t.height - cut - keep));
                crop.SetPixels(0, t.height - cut - keep, t.width, keep, t.GetPixels(0, t.height - keep, t.width, keep));
                crop.Apply(false, true);
                cropSource = t;
            }
            mainPanel.BackgroundTexture = crop; mainPanel.Size = new Vector2(130, 44 - Rows);
        }
    }
}
