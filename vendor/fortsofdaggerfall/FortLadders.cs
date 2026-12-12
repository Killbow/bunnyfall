using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // Snapping ladders in dungeon forts (0.9.5, owner). Dungeon Systems breaks them; its AllLadders setting is the chance.
    //  - A ladder that is the only way up to where it leads never snaps. From its landing the reachable floor is walked
    //    (0.6 m steps, risers up to 0.55 m, nothing solid at knee or chest height in between); if that floor reaches
    //    no stair and no ground, the ladder is the only way there.
    //  - AllLadders whose landings share one floor form a group (Bodius's wall walk): any may snap, but the last sound one holds.
    //  - A fort where every ladder could snap protects the one nearest its main gate, so one always holds.
    //  - A broken ladder stays broken for three in-game days (FortPopulation), then it is found mended.
    // Town forts' ladders never snap.
    public partial class FortLevel
    {
        public const int LadderRepairDays = 3;
        public readonly List<DungeonLadder> AllLadders = new List<DungeonLadder>();
        public readonly List<int> LadderGroups = new List<int>();   // per ladder: -1 never snaps, else its group
        public readonly List<bool> LadderGroupOpen = new List<bool>();   // per group: its floor reaches a stair or the ground

        void PlanLadderSnaps()
        {
            AllLadders.Clear(); LadderGroups.Clear(); LadderGroupOpen.Clear();
            AllLadders.AddRange(GetComponentsInChildren<DungeonLadder>());
            if (Plan.Town || AllLadders.Count == 0) return;
            Physics.SyncTransforms();
            var stairs = WalkableStairs();
            var landings = AllLadders.Select(Landing).ToList();
            var group = Enumerable.Repeat(-2, AllLadders.Count).ToArray();
            for (int i = 0; i < AllLadders.Count; i++)
            {
                if (group[i] != -2) continue;
                if (!landings[i].HasValue) { group[i] = -1; continue; }
                bool open; var joined = WalkFloor(landings[i].Value, stairs, landings, out open); if (!joined.Contains(i)) joined.Add(i);
                if (!open && joined.Count == 1) { group[i] = -1; continue; }
                foreach (int j in joined) if (group[j] == -2) group[j] = LadderGroupOpen.Count;
                LadderGroupOpen.Add(open);
            }
            // At least one ladder holds: a closed group always keeps one; otherwise the one nearest the main gate.
            if (!group.Any(g => g == -1) && !group.Any(g => g >= 0 && !LadderGroupOpen[g]))
            {
                Vector3 gate = transform.TransformPoint(Arrival);
                int nearest = Enumerable.Range(0, AllLadders.Count).OrderBy(i => Vector3.Distance(AllLadders[i].transform.position, gate)).First();
                group[nearest] = -1;
            }
            LadderGroups.AddRange(group);
            for (int i = 0; i < AllLadders.Count; i++)
            {
                var ladder = AllLadders[i]; int g = group[i];
                ladder.Snappable = g != -1;
                if (g >= 0 && !LadderGroupOpen[g])
                {
                    var mates = Enumerable.Range(0, AllLadders.Count).Where(j => group[j] == g).Select(j => AllLadders[j]).ToList();
                    ladder.MaySnap = () => mates.Any(m => m != null && m != ladder && !m.Broken);
                }
            }
            Debug.Log("[Forts] " + Plan.Source + ": " + AllLadders.Count + " ladders; never snap " + group.Count(g => g == -1) + "; groups " +
                string.Join(", ", Enumerable.Range(0, LadderGroupOpen.Count).Select(g => group.Count(x => x == g) + (LadderGroupOpen[g] ? " open" : " closed")).ToArray()));
        }
        List<Bounds> WalkableStairs()
        {
            return GetComponentsInChildren<Renderer>(true).Where(r => r.enabled &&
                r.name.IndexOf("stair", System.StringComparison.OrdinalIgnoreCase) >= 0 &&
                r.GetComponentInParent<DungeonLadder>() == null).Select(r => { var b = r.bounds; b.Expand(0.5f); return b; }).ToList();
        }
        // Where the ladder sets you down (as DungeonLadder.ExitTop does), or null when nothing is there.
        static Vector3? Landing(DungeonLadder ladder)
        {
            Vector3 exit = ladder.transform.TransformPoint(new Vector3(0, ladder.Height + 0.05f, -ladder.ExitDistance)); RaycastHit hit;
            if (!Physics.Raycast(exit + Vector3.up * 0.3f, Vector3.down, out hit, ladder.Height, ~0, QueryTriggerInteraction.Ignore)) return null;
            return hit.point;
        }
        // The floor walkable from `start`. Returns the ladders whose landings are on it; open = it reaches a stair or the ground
        // (or is too large to be a closed platform).
        List<int> WalkFloor(Vector3 start, List<Bounds> stairs, List<Vector3?> landings, out bool open)
        {
            const float step = 0.6f; const int cap = 5000;
            var reached = new List<int>(); open = false;
            var seen = new HashSet<Vector3Int>(); var queue = new Queue<Vector3>(); queue.Enqueue(start);
            System.Func<Vector3, Vector3Int> key = p => new Vector3Int(Mathf.RoundToInt(p.x / step), Mathf.RoundToInt(p.y / 0.5f), Mathf.RoundToInt(p.z / step));
            seen.Add(key(start));
            var dirs = new[] { transform.right, -transform.right, transform.forward, -transform.forward };
            while (queue.Count > 0)
            {
                if (seen.Count >= cap) { open = true; break; }
                Vector3 p = queue.Dequeue();
                if (transform.InverseTransformPoint(p).y < 0.4f || stairs.Any(s => s.Contains(p + Vector3.up * 0.1f))) { open = true; break; }
                for (int j = 0; j < landings.Count; j++)
                    if (landings[j].HasValue && !reached.Contains(j) && Mathf.Abs(landings[j].Value.y - p.y) < 0.6f &&
                        new Vector2(landings[j].Value.x - p.x, landings[j].Value.z - p.z).magnitude < 0.9f) reached.Add(j);
                foreach (var dir in dirs)
                {
                    if (Physics.Raycast(p + Vector3.up * 0.7f, dir, step, ~0, QueryTriggerInteraction.Ignore) ||
                        Physics.Raycast(p + Vector3.up * 1.4f, dir, step, ~0, QueryTriggerInteraction.Ignore)) continue;
                    RaycastHit hit; Vector3 q = p + dir * step;
                    if (!Physics.Raycast(q + Vector3.up * 0.9f, Vector3.down, out hit, 1.6f, ~0, QueryTriggerInteraction.Ignore)) continue;   // an edge
                    if (hit.normal.y < 0.6f || Mathf.Abs(hit.point.y - p.y) > 0.55f) continue;
                    if (seen.Add(key(hit.point))) queue.Enqueue(hit.point);
                }
            }
            return reached;
        }
        // Broken ladders from the fort's record: still broken within three days, mended after; new breaks are recorded.
        void RestoreLadders(FortPopulation state)
        {
            long now = DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime();
            var broken = new List<int>(); var times = new List<long>();
            if (state.BrokenLadders != null && state.BrokenLadderTimes != null)
                for (int i = 0; i < state.BrokenLadders.Length && i < state.BrokenLadderTimes.Length; i++)
                {
                    int index = state.BrokenLadders[i];
                    if (index < 0 || index >= AllLadders.Count || now - state.BrokenLadderTimes[i] >= LadderRepairDays * 24 * 60) continue;
                    AllLadders[index].Snap(false); broken.Add(index); times.Add(state.BrokenLadderTimes[i]);
                }
            state.BrokenLadders = broken.ToArray(); state.BrokenLadderTimes = times.ToArray();
            for (int i = 0; i < AllLadders.Count; i++)
            {
                int index = i;
                AllLadders[i].Snapped += () =>
                {
                    state.BrokenLadders = (state.BrokenLadders ?? new int[0]).Concat(new[] { index }).ToArray();
                    state.BrokenLadderTimes = (state.BrokenLadderTimes ?? new long[0]).Concat(new[] { (long)DaggerfallUnity.Instance.WorldTime.Now.ToClassicDaggerfallTime() }).ToArray();
                };
            }
        }
    }
}
