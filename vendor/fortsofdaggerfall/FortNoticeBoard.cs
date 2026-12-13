using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner 2026-11-22): with the Notice Boards mod, a town fort's board stands just inside its main gate, beside the path in
    // and facing it. Notice Boards builds its board ("Notice Board", a child of the location) near the middle of DFU's street grid,
    // which knows nothing of the fort, so Forts moves it. City forts (their city has its own board) get none: the board is hidden,
    // not destroyed, because Notice Boards rebuilds a missing one.
    public class FortNoticeBoard : MonoBehaviour
    {
        public FortLevel Level; float next; Transform placed; bool sought; Vector3? spot; float yaw;
        void Update()
        {
            if (Level == null || Time.unscaledTime < next) return;
            next = Time.unscaledTime + 1;
            var location = Level.transform.parent; if (location == null) return;
            var board = location.Find("Notice Board");
            if (board == null || board == placed) return;
            placed = board;
            if (Level.CityFort) { board.gameObject.SetActive(false); Debug.Log("[Forts] " + Level.name + ": city fort, Notice Boards' board hidden"); return; }
            if (!sought) { sought = true; spot = Level.NoticeBoardSpot(out yaw); }
            if (!spot.HasValue) { Debug.Log("[Forts] " + Level.name + ": no yard spot for the notice board; left where Notice Boards put it"); return; }
            board.position = Level.transform.TransformPoint(spot.Value);
            board.rotation = Level.transform.rotation * Quaternion.Euler(0, yaw, 0);
            Debug.Log("[Forts] " + Level.name + ": notice board moved inside the main gate");
        }
    }

    public partial class FortLevel
    {
        // Open yard 4-16 m inside the main gate, 1.2-3.5 m off the edge of a path, nearest the gate; the board's letters (its -Z face)
        // turn to the path. Null when nothing fits.
        internal Vector3? NoticeBoardSpot(out float yaw)
        {
            yaw = 0; Physics.SyncTransforms();
            System.Func<Vector3, float> offPath = s => Plan.Paths.Min(p => DistanceToSegment(s, p.Start, p.End) - p.Width / 2);
            // A runtime grid (YardSpots reads renderer bounds, and after BatchStone the masonry batch's bounds cover the whole fort).
            var grid = new System.Collections.Generic.List<Vector3>();
            for (float x = -HalfX + 1; x < HalfX - 1; x += 0.9f) for (float z = -HalfZ + 1; z < HalfZ - 1; z += 0.9f) grid.Add(new Vector3(x, 0.06f, z));
            var spots = grid.Where(s => InsideWalls(s) && FlatXZ(s - Courtyard).magnitude > 4 && FlatXZ(s - Courtyard).magnitude < 16 &&
                offPath(s) > 1.2f && offPath(s) < 3.5f && !InKeepApron(s, 1) && !BeforeTowerDoor(s, 1) &&
                (Plan.Decorations == null || Plan.Decorations.All(d => d.Position.y > 1 || FlatXZ(d.Position - s).magnitude > 1.6f)) &&   // flats have no colliders
                Physics.OverlapBox(transform.TransformPoint(s + Vector3.up * 1.4f), new Vector3(1.3f, 1.1f, 1.3f), transform.rotation, ~0, QueryTriggerInteraction.Ignore)
                    .All(c => c is TerrainCollider)).OrderBy(s => FlatXZ(s - Courtyard).magnitude).ToList();
            if (spots.Count == 0) return null;
            var at = spots[0];
            var path = Plan.Paths.OrderBy(p => DistanceToSegment(at, p.Start, p.End)).First();
            Vector3 a = path.Start, b = path.End, ab = b - a; float t = ab.sqrMagnitude < 0.01f ? 0 : Mathf.Clamp01(Vector3.Dot(at - a, ab) / ab.sqrMagnitude);
            Vector3 face = a + ab * t - at; face.y = 0;
            yaw = Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg + 180;   // letters on -Z
            return new Vector3(at.x, 0, at.z);
        }
    }
}
