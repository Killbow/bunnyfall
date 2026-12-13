using System.Collections.Generic;
using System.Linq;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        IEnumerable<FortBuilding> DesertDecks()
        {
            var gate = MainGate;
            return Plan.Buildings.Where(b => (b.Kind >= 30 && b.Kind <= 34) || b == gate);
        }

        Vector3 DeckCentre(FortBuilding b)
        {
            return Cell(b.X + b.Width / 2f, 0, b.Z + b.Depth / 2f);
        }

        bool DesertDeckReachable(FortBuilding b, List<Bounds> stairs, List<Vector3?> landings)
        {
            var centre = transform.TransformPoint(DeckCentre(b));
            RaycastHit floor;
            if (!Physics.Raycast(centre + Vector3.up * 6.7f, Vector3.down, out floor, 0.8f,
                ~LayerMask.GetMask("Player", "Enemies"), QueryTriggerInteraction.Ignore))
                return false;
            bool stair;
            var reached = WalkFloor(floor.point, stairs, landings, out stair);
            return stair || reached.Count > 0;
        }

        void BuildDesertDeckAccess()
        {
            Physics.SyncTransforms();
            var stairs = WalkableStairs();
            var landings = GetComponentsInChildren<DungeonLadder>().Select(Landing).ToList();
            foreach (var deck in DesertDecks())
            {
                if (DesertDeckReachable(deck, stairs, landings)) continue;
                var ladder = AddDesertDeckLadder(deck);
                if (ladder == null)
                {
                    Debug.LogWarning("[Forts] " + Plan.Source + ": no courtyard ladder site for deck " + deck.Step);
                    continue;
                }
                Physics.SyncTransforms();
                landings.Add(Landing(ladder));
            }
        }

        internal bool DesertDecksHaveAccess()
        {
            var stairs = WalkableStairs();
            var landings = GetComponentsInChildren<DungeonLadder>().Select(Landing).ToList();
            return DesertDecks().All(deck => DesertDeckReachable(deck, stairs, landings));
        }

        DungeonLadder AddDesertDeckLadder(FortBuilding b)
        {
            bool gate = b == MainGate;
            var centre = DeckCentre(b);
            var keep = DeckCentre(Plan.Buildings.Single(k => k.Kind == 38));
            var toKeep = (keep - centre).normalized;
            string style = gate ? "Square" : StyleOf(b);
            bool round = style != "Square" && style != "Machicolated";
            var faces = gate ? new[] { Quaternion.Euler(0, b.Yaw, 0) * Vector3.forward } :
                Enumerable.Range(0, round ? 8 : 4).Select(i => Quaternion.Euler(0, i * (round ? 45 : 90), 0) * Vector3.forward)
                    .Where(face => Vector3.Dot(face, toKeep) > 0.05f).OrderByDescending(face => Vector3.Dot(face, toKeep)).ToArray();
            float top = round ? 6.04f : 6f;
            int solid = ~LayerMask.GetMask("Player", "Enemies");
            foreach (var face in faces)
            {
                Vector3 across = Vector3.Cross(Vector3.up, face);
                float half = (Mathf.Abs(face.x) > 0.5f ? b.Width : b.Depth) * S / 2;
                if (round) half = Mathf.Min(b.Width, b.Depth) * S / 2;
                float retreat = style == "DesertTaper" ? half * 0.14f : 0;
                var turn = Quaternion.LookRotation(face);
                foreach (float side in gate ? new[] { -2.7f, 2.7f } : round ? new[] { 0f } : new[] { 0f, -1.8f, 1.8f })
                {
                    Vector3 foot = centre + face * (half + 0.22f) + across * side;
                    if (!DesertLadderApproachesYard(foot, face)) continue;
                    var column = transform.TransformPoint(foot + face * 0.46f + Vector3.up * 3.1f);
                    if (Physics.OverlapBox(column, new Vector3(0.45f, 2.75f, 0.23f), transform.rotation * turn,
                        solid, QueryTriggerInteraction.Ignore).Length != 0) continue;
                    float exitDistance = 0.87f + retreat;
                    Vector3 exit = transform.TransformPoint(foot - face * exitDistance);
                    RaycastHit floor;
                    if (!Physics.Raycast(exit + Vector3.up * (top + 0.45f), Vector3.down, out floor, 0.65f,
                        solid, QueryTriggerInteraction.Ignore)) continue;
                    Vector3 lip = transform.TransformPoint(foot - face * (0.3f + retreat) + Vector3.up * (top + 0.57f));
                    var merlons = Physics.OverlapBox(lip, new Vector3(0.56f, 0.6f, 0.45f), transform.rotation * turn,
                        solid, QueryTriggerInteraction.Ignore);
                    foreach (var stone in merlons.Where(c => c.name == "Tower merlon" || c.name == "Gatehouse battlement"))
                    {
                        stone.gameObject.SetActive(false);
                        Destroy(stone.gameObject);
                    }
                    var ladder = DungeonLadder.Create(transform, foot, top + 1.15f, turn.eulerAngles.y);
                    ladder.gameObject.name = gate ? "Courtyard gatehouse ladder" : "Courtyard tower ladder";
                    ladder.ExitDistance = exitDistance;
                    Ladders.Add(ladder);
                    return ladder;
                }
            }
            return null;
        }

        // A curved tower's footprint is wider than its actual shell on a diagonal.
        // Check the real approach until it reaches an inside cell beyond that footprint.
        bool DesertLadderApproachesYard(Vector3 foot, Vector3 face)
        {
            int solid = ~LayerMask.GetMask("Player", "Enemies");
            Vector3 waist = transform.TransformPoint(foot + face * 0.58f + Vector3.up * 0.9f);
            for (float distance = 0.68f; distance <= 3.4f; distance += 0.45f)
            {
                if (!InsideWalls(foot + face * distance)) continue;
                RaycastHit hit;
                return !Physics.SphereCast(waist, 0.32f, transform.TransformDirection(face), out hit, distance - 0.5f,
                    solid, QueryTriggerInteraction.Ignore);
            }
            return false;
        }

        internal bool DesertLadderApproachesYard(DungeonLadder ladder)
        {
            return DesertLadderApproachesYard(transform.InverseTransformPoint(ladder.transform.position),
                transform.InverseTransformDirection(ladder.transform.forward));
        }
    }
}
