using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 0.9.0 owner round, "spice up the forts":
    //  - Second ways in: orc and brigand keeps get a rotten postern (break, pry or pick it) or a knotted rope left hanging
    //    down the outside of a wall; undead keeps instead have collapsed wall sections (breaches) with rubble, the wall walk
    //    bridged over each by rotten boards that give way underfoot.
    //  - Banners sway in the wind; hanging corpses sway against the wall or turn slowly on their ropes.
    //  - Wall torches along the curtain and at the gatehouses, lit from dusk to morning (DFU's city-lights hours).
    public partial class FortLevel
    {
        public readonly List<Vector2Int> Breaches = new List<Vector2Int>(), Posterns = new List<Vector2Int>();
        public readonly List<DungeonLadder> ClimbRopes = new List<DungeonLadder>();
        public readonly List<DungeonCollapse> RottenBoards = new List<DungeonCollapse>();
        public Transform NightTorches { get; private set; }
        internal bool Undead { get { return dungeonType == DFRegion.DungeonTypes.Crypt || dungeonType == DFRegion.DungeonTypes.VampireHaunt; } }

        // A straight stretch of full-height curtain, one or two cells thick: walls two cells either way along it, the courtyard
        // on one side and open ground (not moat) on the other, away from the main gate and the rampart stair.
        public struct WallSite { public Vector2Int Cell, Out; public int Thick; public float Top; }   // Top: wall-walk height
        List<WallSite> WallSites()
        {
            var sites = new List<WallSite>();
            System.Func<int, int, int> kind = (x, z) => x < 0 || z < 0 || x >= Plan.Width || z >= Plan.Depth ? -1 : Plan.Cells[z * Plan.Width + x];
            System.Func<int, int, bool> high = (x, z) => kind(x, z) >= 10 && kind(x, z) <= 13;   // full (10, 12) or low (11, 13) curtain
            System.Func<int, int, bool> low = (x, z) => kind(x, z) == 11 || kind(x, z) == 13;
            System.Func<int, int, bool> open = (x, z) => { int k = kind(x, z); return k >= 0 && !(k >= 10 && k <= 13) && !(k >= 30 && k <= 43) && k != MoatCell; };
            var gate = Plan.Buildings.Single(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            Vector3 gateAt = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f);
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    if (!high(x, z)) continue;
                    foreach (var along in new[] { new Vector2Int(1, 0), new Vector2Int(0, 1) })
                    {
                        var across = new Vector2Int(along.y, along.x);
                        foreach (int sign in new[] { 1, -1 })
                        {
                            var o = new Vector2Int(sign * across.x, sign * across.y);
                            if (!open(x - o.x, z - o.y) || !InsideWalls(Cell(x - o.x + 0.5f, 0, z - o.y + 0.5f))) continue;   // courtyard behind
                            int t = 1; while (t < 3 && high(x + o.x * t, z + o.y * t) && low(x + o.x * t, z + o.y * t) == low(x, z)) t++;
                            int ox = x + o.x * t, oz = z + o.y * t;
                            if (!open(ox, oz) || InsideWalls(Cell(ox + 0.5f, 0, oz + 0.5f))) continue;                      // open ground in front
                            bool straight = true;
                            for (int k = 0; k < t && straight; k++)
                                for (int d = -2; d <= 2 && straight; d++)
                                    if (d != 0 && !high(x + o.x * k + along.x * d, z + o.y * k + along.y * d)) straight = false;
                            if (!straight) continue;
                            var site = new WallSite { Cell = new Vector2Int(x, z), Out = o, Thick = t, Top = low(x, z) ? 3.5f : 6.0f };
                            Vector3 at = SiteCentre(site);
                            if (Vector3.Distance(at, gateAt) < 10 || Vector2.Distance(new Vector2(at.x, at.z), new Vector2(Plan.StairTop.x, Plan.StairTop.z)) < 5) continue;
                            sites.Add(site);
                        }
                    }
                }
            return sites.OrderByDescending(s => Vector3.Distance(SiteCentre(s), gateAt)).ToList();   // farthest from the main gate first
        }
        Vector3 SiteCentre(WallSite s) { return Cell(s.Cell.x + 0.5f + s.Out.x * (s.Thick - 1) / 2f, 0, s.Cell.y + 0.5f + s.Out.y * (s.Thick - 1) / 2f); }
        void Open(WallSite s) { for (int k = 0; k < s.Thick; k++) Plan.Cells[(s.Cell.y + s.Out.y * k) * Plan.Width + s.Cell.x + s.Out.x * k] = 0; }
        // Before the curtain is built (Build): pick this fort's second way in and open its wall cells.
        // Fort Karis's garden doorway (FortMaze.cs). Never a plain WallSite field: a FortLevel field of its own nested struct type
        // makes Mono lay WallSite out wrong, and every method using it then aborts the JIT (amd64_is_imm32 assertion).
        readonly List<WallSite> karisSiteHolder = new List<WallSite>(1);
        WallSite karisSite { get { return karisSiteHolder[0]; } set { karisSiteHolder.Clear(); karisSiteHolder.Add(value); } }
        int[] originalKinds; readonly List<WallSite> breachSites = new List<WallSite>(), posternSites = new List<WallSite>();
        void PlanSecondEntrance()
        {
            if (Plan.Town) return;
            var gate = Plan.Buildings.Single(b => b.Kind >= 40 && b.Kind <= 43 && b.Step == Plan.MainGateStep);
            var rotation = Quaternion.Euler(0, gate.Yaw, 0); bool turned = gate.Yaw % 180 != 0;
            Courtyard = Cell(gate.X + gate.Width / 2f, 0, gate.Z + gate.Depth / 2f) + rotation * Vector3.forward * ((turned ? gate.Width : gate.Depth) * S / 2 + 3);
            InsideWalls(Courtyard);   // fixes the courtyard flood before any wall cell opens
            var sites = WallSites(); if (sites.Count == 0) { Debug.Log("[Forts] " + Plan.Source + ": no wall site for a second way in"); return; }
            originalKinds = (int[])Plan.Cells.Clone();
            if (Undead)
            {
                foreach (var s in sites)   // two breaches, well apart
                {
                    if (breachSites.Count == 2) break;
                    if (breachSites.Any(b => (b.Cell - s.Cell).magnitude < 8)) continue;
                    breachSites.Add(s); Breaches.Add(s.Cell); Open(s);
                }
                return;
            }
            if (LocationId % 2 == 0) { posternSites.Add(sites[0]); Posterns.Add(sites[0].Cell); Open(sites[0]); }
        }
        void BuildSecondEntrance()
        {
            if (Plan.Town) return;
            foreach (var s in breachSites) Breach(s);
            foreach (var s in posternSites) Postern(s);
            if (!Undead && posternSites.Count == 0)
            {
                var sites = WallSites(); if (sites.Count > 0) ClimbRope(sites[0]);
            }
        }
        // The outer (field-side) cell of a site, and whether it carried merlons.
        Vector2Int OuterCell(WallSite s) { return s.Cell + s.Out * (s.Thick - 1); }
        bool WasMerloned(WallSite s) { var c = OuterCell(s); int k = originalKinds != null ? originalKinds[c.y * Plan.Width + c.x] : 0; return k == 12 || k == 13; }

        // A doorway through the curtain with a lintel carrying the wall walk, and a rotten plank door on its outer face.
        void Postern(WallSite site)
        {
            Vector3 mid = SiteCentre(site), outward = new Vector3(site.Out.x, 0, site.Out.y); float deep = S * site.Thick;
            var turn = Quaternion.LookRotation(outward); float door = Mathf.Min(2.5f, site.Top - 0.7f); var c = site.Cell;
            Box("Postern lintel", mid + Vector3.up * ((door + site.Top) / 2), new Vector3(S, site.Top - door, deep), 0, null, turn);
            foreach (float side in new[] { -1f, 1f })
                Box("Postern jamb", mid + turn * new Vector3(side * (S / 2 - 0.15f), door / 2 - 0.1f, 0), new Vector3(0.3f, door + 0.2f, deep), 1, null, turn);
            if (WasMerloned(site)) { var oc = OuterCell(site); Box("Curtain merlon", Cell(oc.x + 0.5f, site.Top + 0.55f, oc.y + 0.5f), new Vector3(0.48f, 1.1f, 0.6f)); }
            var root = new GameObject("Postern door"); root.transform.SetParent(transform, false);
            root.transform.localPosition = mid + outward * (deep / 2 - 0.12f) + Vector3.up * (door / 2 - 0.1f);
            root.transform.localRotation = Quaternion.LookRotation(-outward); movingGeometry.Add(root.transform);   // boards fall outward (-z)
            root.AddComponent<BoxCollider>().size = new Vector3(S - 0.6f, door - 0.1f, 0.16f);
            for (int i = 0; i < 5; i++)
                Box("Rotten postern board", new Vector3(-0.48f + i * 0.24f, (i % 2) * 0.04f, 0), new Vector3(0.22f, door - 0.2f - (i % 3) * 0.12f, 0.06f), 2, root.transform)
                    .GetComponent<Collider>().enabled = false;
            foreach (float y in new[] { -0.7f, 0.7f })
                Box("Postern batten", new Vector3(0, y, -0.05f), new Vector3(S - 0.7f, 0.14f, 0.05f), 2, root.transform, Quaternion.Euler(0, 0, y * 6)).GetComponent<Collider>().enabled = false;
            Session.AddBarricade(root, "postern-" + c.x + "-" + c.y, 3, 6, "A rotten door bars this narrow postern.");
        }

        // A knotted rope and grapnel left hanging down the outer face of the curtain (a Dungeon Systems ladder underneath).
        void ClimbRope(WallSite site)
        {
            Vector3 outward = new Vector3(site.Out.x, 0, site.Out.y), along = new Vector3(site.Out.y, 0, site.Out.x);
            Vector3 foot = SiteCentre(site) + outward * (S * site.Thick / 2 + 0.05f) + along * (S / 2);   // between two merlons
            var ladder = DungeonLadder.Create(transform, foot, site.Top + 1.15f, Mathf.Atan2(outward.x, outward.z) * Mathf.Rad2Deg, 0.4f);
            foreach (var r in ladder.GetComponentsInChildren<Renderer>()) r.enabled = false;
            var hemp = new Material(Shader.Find("Daggerfall/Default")); hemp.color = new Color(0.5f, 0.38f, 0.22f); owned.Add(hemp);
            var rope = Box("Climbing rope", foot + Vector3.up * (site.Top + 0.1f) / 2 + outward * 0.04f, new Vector3(0.05f, site.Top + 0.1f, 0.05f), 2);
            rope.GetComponent<Renderer>().sharedMaterial = hemp; rope.GetComponent<Collider>().enabled = false;
            for (float y = 0.5f; y < site.Top; y += 0.45f)
            {
                var knot = Box("Climbing rope knot", foot + Vector3.up * y + outward * 0.04f, new Vector3(0.1f, 0.1f, 0.1f), 2);
                knot.GetComponent<Renderer>().sharedMaterial = hemp; knot.GetComponent<Collider>().enabled = false;
            }
            Box("Grapnel", foot + Vector3.up * (site.Top + 0.08f) - outward * 0.35f, new Vector3(0.1f, 0.1f, 0.75f), 4, null, Quaternion.LookRotation(outward)).GetComponent<Collider>().enabled = false;
            ClimbRopes.Add(ladder);
        }

        // A collapsed curtain cell: a broken stump, fallen blocks on both sides, and rotten boards bridging the wall walk.
        void Breach(WallSite site)
        {
            var c = site.Cell; float deep = S * site.Thick;
            Vector3 mid = SiteCentre(site), outward = new Vector3(site.Out.x, 0, site.Out.y), along = new Vector3(site.Out.y, 0, site.Out.x);
            var rng = new System.Random(LocationId * 31 + c.x * 7 + c.y);
            System.Func<float, float, float> r = (a, b) => a + (float)rng.NextDouble() * (b - a);
            float stump = r(0.9f, 1.6f);
            Box("Breach stump", mid + Vector3.up * (stump / 2 - 0.2f), new Vector3(S, stump + 0.2f, deep), 0, null, Quaternion.LookRotation(outward));
            // Jagged broken ends on the standing wall either side.
            foreach (float side in new[] { -1f, 1f })
                for (int k = 0; k < 3; k++)
                {
                    float h = r(site.Top * 0.35f, site.Top - 0.8f);
                    Box("Breach broken edge", mid + along * side * (S / 2 - 0.25f) + outward * r(-deep / 2 + 0.3f, deep / 2 - 0.3f) + Vector3.up * (h / 2),
                        new Vector3(0.5f, h, 0.6f), 0, null, Quaternion.LookRotation(along));
                }
            for (int k = 0; k < 9; k++)
            {
                float side = k % 2 == 0 ? 1 : -1, d = r(deep / 2, deep / 2 + 2.4f), size = r(0.3f, 0.75f);
                Box("Breach rubble", mid + outward * side * d + along * r(-1.4f, 1.4f) + Vector3.up * (size * 0.35f),
                    new Vector3(size * 1.3f, size * 0.7f, size), 0, null, Quaternion.Euler(r(-12, 12), r(0, 360), r(-12, 12)));
            }
            // The wall walk carried across on rotten boards that give way a moment after you step on them.
            var boards = new GameObject("Rotten wall-walk boards"); boards.transform.SetParent(transform, false); boards.transform.localPosition = mid + Vector3.up * (site.Top - 0.08f);
            movingGeometry.Add(boards.transform);
            int count = Mathf.RoundToInt(deep / 0.4f);
            for (int i = 0; i < count; i++)
                Box("Rotten board", outward * (-deep / 2 + 0.2f + i * 0.4f), new Vector3(0.36f, 0.08f, S + 0.5f), 2, boards.transform, Quaternion.LookRotation(along));
            RottenBoards.Add(Session.AddCollapsingFloor("breach-boards-" + c.x + "-" + c.y, boards, 0.7f));
        }

        // Wall torches on the courtyard face of the curtain (about one cell in four, at most 14) and either side of each
        // gatehouse portal, always lit (FortNightLights).
        static readonly Vector2Int[] Steps = { new Vector2Int(1, 0), new Vector2Int(-1, 0), new Vector2Int(0, 1), new Vector2Int(0, -1) };
        void BuildNightTorches()
        {
            NightTorches = new GameObject("Night torches").transform; NightTorches.SetParent(transform, false);
            int placed = 0;
            for (int z = 0; z < Plan.Depth && placed < 14; z++)
                for (int x = 0; x < Plan.Width && placed < 14; x++)
                {
                    int k = Plan.Cells[z * Plan.Width + x]; if ((k != 10 && k != 12) || (x * 7 + z * 3) % 4 != 0) continue;
                    foreach (var s in Steps)
                    {
                        int nx = x + s.x, nz = z + s.y; if (nx < 0 || nz < 0 || nx >= Plan.Width || nz >= Plan.Depth || Plan.Cells[nz * Plan.Width + nx] != 0) continue;
                        if (!InsideWalls(Cell(nx + 0.5f, 0, nz + 0.5f))) continue;
                        Vector3 face = Cell(x + 0.5f + s.x * 0.5f, 0, z + 0.5f + s.y * 0.5f);
                        PlaceFlat("Wall torch", 210, 18, face + new Vector3(s.x, 0, s.y) * 0.22f + Vector3.up * 2.3f, NightTorches); placed++; break;
                    }
                }
            foreach (var g in Plan.Buildings.Where(b => b.Kind >= 40 && b.Kind <= 43))
            {
                Vector3 p = Cell(g.X + g.Width / 2f, 0, g.Z + g.Depth / 2f); var rot = Quaternion.Euler(0, g.Yaw, 0);
                float d = (g.Yaw % 180 != 0 ? g.Width : g.Depth) * S;
                foreach (float face in new[] { -1f, 1f }) foreach (float side in new[] { -1f, 1f })
                        PlaceFlat("Gatehouse torch", 210, 18, p + rot * new Vector3(side * 2.35f, 2.4f, face * (d / 2 + 0.22f)), NightTorches);
            }
        }

        // Banners and corpses move: hangings swing about their top, corpses on ropes turn slowly.
        void AddSway(GameObject prop, Vector3 worldPivot, Vector3 axis, float degrees, float period, bool banner = false)
        {
            var sway = prop.AddComponent<FortSway>(); sway.Init(worldPivot, axis, degrees, period, LocationId * 13 + Mathf.Abs(prop.GetInstanceID() % 97), banner);
            if (ArtHangings.Any(a => a.Key != null && a.Key.gameObject == prop && a.Value.StartsWith("undead_banner"))) sway.Creak = DungeonArt.Sound("rope-creak.ogg");
        }
    }

    // 1.0.5 (owner 2026-11-22): fort lights burn day and night. DFU's DaggerfallLight switches an outdoor light with the city-light
    // hours unless it is marked InteriorLight, so every light at the fort's location (Forts' own flames and a town's) is marked and kept on.
    public class FortNightLights : MonoBehaviour
    {
        public FortLevel Level; float next;
        void Update()
        {
            if (Level == null || Time.unscaledTime < next) return;
            next = Time.unscaledTime + 5;
            if (Level.NightTorches != null && !Level.NightTorches.gameObject.activeSelf) Level.NightTorches.gameObject.SetActive(true);
            var root = Level.transform.parent != null ? Level.transform.parent : Level.transform;
            foreach (var light in root.GetComponentsInChildren<DaggerfallLight>(true))
            {
                light.InteriorLight = true;
                var lamp = light.GetComponent<Light>(); if (lamp != null && !lamp.enabled) lamp.enabled = true;
            }
        }
    }

    // Swings an object about a fixed pivot: angle = degrees * (slow sine + a little gust).
    public class FortSway : MonoBehaviour
    {
        Vector3 pivot, axis, offset; Quaternion rest; float degrees, period, phase;
        bool banner;
        public float Angle { get; private set; }
        // Optional creak (owner recording, Dungeon Systems): played as the swing turns back, when the player is near.
        public AudioClip Creak; public int Creaks { get; private set; } float lastCreak = -99, lastAngle; bool rising;
        public void Init(Vector3 worldPivot, Vector3 worldAxis, float deg, float seconds, int seed, bool banner = false)
        {
            pivot = transform.parent.InverseTransformPoint(worldPivot); axis = transform.parent.InverseTransformDirection(worldAxis).normalized;
            offset = transform.localPosition - pivot; rest = transform.localRotation; degrees = deg; period = seconds; phase = seed * 0.37f;
            this.banner = banner;
        }
        // Moves the swing with its object (0.9.2: hangings lowered under a keep window).
        public void Shift(Vector3 worldDelta) { pivot += transform.parent.InverseTransformVector(worldDelta); }
        void Update()
        {
            if (GameManager.IsGamePaused || period <= 0) return;
            bool animate = !banner || DungeonArt.AnimateBanners;
            if (!animate && Angle == 0) return;
            float t = Time.time * 2 * Mathf.PI / period + phase;
            Angle = animate ? degrees * (Mathf.Sin(t) * 0.8f + Mathf.Sin(t * 2.3f + 1.1f) * 0.2f) : 0;
            var turn = Quaternion.AngleAxis(Angle, axis);
            transform.localPosition = pivot + turn * offset; transform.localRotation = turn * rest;
            bool up = Angle > lastAngle; lastAngle = Angle;
            if (up == rising) return; rising = up;
            if (Creak == null || Time.time - lastCreak < 6 || !GameManager.HasInstance) return;
            if (Vector3.Distance(GameManager.Instance.PlayerObject.transform.position, transform.position) > 14) return;
            lastCreak = Time.time; Creaks++; AudioSource.PlayClipAtPoint(Creak, transform.position, DaggerfallUnity.Settings.SoundVolume * 0.6f);
        }
    }
}
