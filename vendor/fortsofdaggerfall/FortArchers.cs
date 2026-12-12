using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 1.0.7 (owner, 2026-11-23): a fort town's archers keep to its walls, not to the garrison in the streets. They stand on the wall
    // walk facing out, about one in three walking a straight stretch of it (FortPatrol), and one or two stand on the keep roof with
    // the noble, each on a corner of its own (none where no corner has room). The posts are found again on every build, like the
    // gate guards'; the archers are saved enemies (FortPopulation.Archers). Elsewhere archers serve only in cages, quest bands and
    // attacking armies (FortSoldierRegistry.BandKind, CageBand).
    public partial class FortLevel
    {
        public readonly List<FortSoldier> Archers = new List<FortSoldier>();
        // Everyone who takes up arms when the fort is attacked: the garrison and its archers.
        internal IEnumerable<FortSoldier> Defenders { get { return Soldiers.Concat(Archers); } }
        internal struct ArcherPost { public Vector3 At; public float Yaw; public Vector3[] Walk; public bool Roof; }

        void LinkArchers(FortPopulation state)
        {
            var held = FortConquest.Settled(this);
            if (FortConquest.Vacant(this) || !(Plan.Town || held != null)) return;
            int kind = held != null ? FortSoldierRegistry.ForRegion(held.Region) : Plan.RedguardPatrols == null ? SoldierKind : FortSoldierRegistry.RedguardFor(RegionName);
            int archer = FortSoldierRegistry.ArcherFor(kind);
            if (archer == 0) return;   // Karis's orcs, the guild forts, Vocco's guard
            var posts = ArcherPosts();
            if (posts.Count == 0) return;
            FortSoldierRegistry.Register(archer);
            if (state.Archers != null && !(state.Enemies ?? new EnemyData_v1[0]).Any(e => state.Archers.Contains(e.loadID)) &&
                !GetComponentsInChildren<DaggerfallEnemy>(true).Any(e => state.Archers.Contains(e.LoadID)))
                state.Archers = null;   // their record was lost (as LinkSoldiers): post them again
            if (state.Archers == null || state.Archers.Length != posts.Count)
            {
                if (state.Archers != null)
                    foreach (var old in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => x.LoadID != 0 && state.Archers.Contains(x.LoadID)))
                    {
                        SaveLoadManager.DeregisterSerializableGameObject(old.GetComponent<SerializableEnemy>());
                        old.LoadID = 0; old.gameObject.SetActive(false); Destroy(old.gameObject);
                    }
                state.Archers = new ulong[posts.Count];
                for (int i = 0; i < posts.Count; i++)
                {
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(archer), (MobileTypes)archer, posts[i].At + Vector3.up, MobileGender.Male, transform, MobileReactions.Passive);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Archers[i] = DaggerfallUnity.NextUID;
                }
            }
            var live = GetComponentsInChildren<DaggerfallEnemy>(true);
            for (int i = 0; i < posts.Count; i++)
            {
                var e = live.FirstOrDefault(x => x.LoadID == state.Archers[i]);
                if (e == null || e.GetComponent<FortSoldier>() != null) continue;
                var s = e.gameObject.AddComponent<FortSoldier>();
                s.Radius = 0.5f;
                s.Init(transform.TransformPoint(posts[i].At));
                if (posts[i].Walk != null) e.gameObject.AddComponent<FortPatrol>().Init(this, s, posts[i].Walk, i % 2 == 0 ? 0 : posts[i].Walk.Length - 1);
                else { s.Posted = true; s.PostYaw = transform.eulerAngles.y + posts[i].Yaw; }
                Archers.Add(s);
            }
            Debug.Log("[Forts] " + name + ": " + Archers.Count + " archers (" + posts.Count(p => !p.Roof) + " on the walls, " + posts.Count(p => p.Walk != null) +
                " walking them, " + posts.Count(p => p.Roof) + " on the keep roof)");
        }

        internal List<ArcherPost> ArcherPosts()
        {
            var posts = new List<ArcherPost>();
            var rng = new System.Random(LocationId * 29 + 3);
            Physics.SyncTransforms();
            // The wall walk: the top of every full-height curtain cell (kinds 10 and 12, top at 6 m) with standing room.
            var floor = new Dictionary<Vector2Int, Vector3>();
            for (int z = 0; z < Plan.Depth; z++)
                for (int x = 0; x < Plan.Width; x++)
                {
                    int k = Plan.Cells[z * Plan.Width + x]; Vector3 p;
                    if ((k == 10 || k == 12) && Stand(Cell(x + 0.5f, 9, z + 0.5f), 4.5f, 5.3f, 6.9f, 0.3f, out p)) floor[new Vector2Int(x, z)] = p;
                }
            int want = Mathf.Clamp(floor.Count / 10, 2, 5);
            var picked = new List<Vector2Int>();
            foreach (var c in floor.Keys.OrderBy(c => rng.Next()))
            {
                if (picked.Count >= want) break;
                if (picked.All(o => (o - c).sqrMagnitude * S * S >= 100)) picked.Add(c);   // at least 10 m apart
            }
            for (int i = 0; i < picked.Count; i++)
            {
                var c = picked[i]; Vector3 at = floor[c];
                Vector3[] walk = null;
                if (i % 3 == 1)   // about one in three walks his stretch of wall, out and back
                    foreach (var along in new[] { new Vector2Int(1, 0), new Vector2Int(0, 1) })
                    {
                        Vector2Int a = c, b = c;
                        for (int n = 0; n < 4 && floor.ContainsKey(a - along); n++) a -= along;
                        for (int n = 0; n < 4 && floor.ContainsKey(b + along); n++) b += along;
                        if ((b - a).sqrMagnitude >= 9 && (walk == null || (floor[b] - floor[a]).sqrMagnitude > (walk[1] - walk[0]).sqrMagnitude)) walk = new[] { floor[a], floor[b] };
                    }
                posts.Add(new ArcherPost { At = at, Yaw = Mathf.Atan2(at.x, at.z) * Mathf.Rad2Deg, Walk = walk });   // facing out (the plan is centred)
            }
            // The keep roof: one or two of its corners, clear of the noble's way up and his post.
            if (NobleRoute != null && Plan.KeepStyle != "RoundDonjon")
            {
                var keep = KeepBuilding; float inset = 0.9f / S;
                Vector3 centre = Cell(keep.X + keep.Width / 2f, KeepTop.y, keep.Z + keep.Depth / 2f);
                var corners = new List<Vector3>();
                foreach (var g in new[] { new Vector2(keep.X + inset, keep.Z + inset), new Vector2(keep.X + keep.Width - inset, keep.Z + inset),
                    new Vector2(keep.X + inset, keep.Z + keep.Depth - inset), new Vector2(keep.X + keep.Width - inset, keep.Z + keep.Depth - inset) })
                {
                    Vector3 p;
                    if (!Stand(Cell(g.x, KeepTop.y + 0.25f, g.y), 0.6f, KeepTop.y - 0.45f, KeepTop.y + 0.45f, 0.35f, out p)) continue;
                    if (NobleRoute.Any(r => Mathf.Abs(r.y - p.y) < 1 && Flat(r - p) < 1.6f) || Flat(KeepTop - p) < 1.6f) continue;
                    corners.Add(p);
                }
                int roof = Mathf.Min(corners.Count, 1 + rng.Next(2));
                foreach (var p in corners.OrderBy(c => rng.Next()).Take(roof))
                {
                    Vector3 o = p - centre;
                    posts.Add(new ArcherPost { At = p, Yaw = Mathf.Atan2(o.x, o.z) * Mathf.Rad2Deg, Roof = true });
                }
            }
            return posts;
        }
        static float Flat(Vector3 v) { v.y = 0; return v.magnitude; }
        // Fort-local floor under `from` (within `depth` below it, between `low` and `high`): level, part of the fort, with head room.
        bool Stand(Vector3 from, float depth, float low, float high, float radius, out Vector3 at)
        {
            at = Vector3.zero; RaycastHit hit;
            if (!Physics.Raycast(transform.TransformPoint(from), Vector3.down, out hit, depth, ~0, QueryTriggerInteraction.Ignore) ||
                !hit.transform.IsChildOf(transform) || hit.normal.y < 0.9f) return false;
            Vector3 local = transform.InverseTransformPoint(hit.point);
            if (local.y < low || local.y > high) return false;
            if (Physics.CheckCapsule(hit.point + Vector3.up * (radius + 0.15f), hit.point + Vector3.up * 1.7f, radius, ~0, QueryTriggerInteraction.Ignore)) return false;
            at = local; return true;
        }
    }
}
