using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // Side gatehouses (0.9.1, owner): a gatehouse other than the main gate used to be an open passage. Where it stands in a
    // wall run (a wall cell beside it), towns get a town gate (portcullis opened by day, roof winch, the main gate's banners)
    // and dungeon forts either a portcullis that stays shut (roof winch only) or a large nailed barrier. Each gets a ladder
    // on its inner face, up to the roof. Lone gatehouses stay open.
    public partial class FortLevel
    {
        public const int SideGatePortcullis = 1, SideGateBarrier = 2, SideGateTown = 3;
        public class SideGateInfo { public int Kind; public Vector3 Centre, Inside; public DungeonMover Mover; public GameObject Handle, Collision; public DungeonBreakable Barrier; public DungeonLadder Ladder; }
        public readonly List<SideGateInfo> SideGates = new List<SideGateInfo>();

        int SideGateKind(FortBuilding b)
        {
            bool turned = b.Yaw % 180 != 0;
            System.Func<int, int, bool> wall = (x, z) => x >= 0 && z >= 0 && x < Plan.Width && z < Plan.Depth && Plan.Cells[z * Plan.Width + x] >= 10 && Plan.Cells[z * Plan.Width + x] <= 13;
            bool walled = !turned
                ? Enumerable.Range(b.Z, b.Depth).Any(z => wall(b.X - 1, z) || wall(b.X + b.Width, z))
                : Enumerable.Range(b.X, b.Width).Any(x => wall(x, b.Z - 1) || wall(x, b.Z + b.Depth));
            if (!walled) return 0;
            if (Plan.Town) return SideGateTown;
            return (uint)(LocationId * 31 + b.X * 7919 + b.Z * 104729) % 2 == 0 ? SideGatePortcullis : SideGateBarrier;
        }
        // Into the fort: the gate axis pointing towards the keep (or the fort's middle).
        Vector3 InsideOf(Vector3 p, Quaternion rotation)
        {
            var keep = Plan.Buildings.FirstOrDefault(k => k.Kind == 38);
            Vector3 centre = keep != null ? Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f) : Vector3.zero;
            Vector3 axis = rotation * Vector3.forward; Vector3 to = centre - p; to.y = 0;
            return Vector3.Dot(axis, to) >= 0 ? axis : -axis;
        }
        // The ladder stands on the inner face of a pier, beside the passage.
        Vector3 SideGateLadderFoot(Vector3 p, Vector3 inside, float w, float d, float side)
        {
            Vector3 right = Vector3.Cross(Vector3.up, inside);
            return p + inside * (d / 2 + 0.05f) + right * ((w - side) / 2);
        }
        void SideGate(FortBuilding b, int kind, Vector3 p, Vector3 inside, float w, float d, float side)
        {
            var info = new SideGateInfo { Kind = kind, Centre = p, Inside = inside }; SideGates.Add(info);
            var inRot = Quaternion.LookRotation(inside); string id = "side-gate-" + b.X + "-" + b.Z;
            Vector3 foot = SideGateLadderFoot(p, inside, w, d, side);
            info.Ladder = DungeonLadder.Create(transform, foot, 6.0f + 1.15f, Mathf.Atan2(inside.x, inside.z) * Mathf.Rad2Deg);
            if (kind == SideGateBarrier) { info.Barrier = Barrier(id, p, inRot, d); return; }
            // A portcullis like the main gate's, worked from a winch on the roof, facing into the fort.
            var geometry = new GameObject("Side portcullis").transform; geometry.SetParent(transform, false); movingGeometry.Add(geometry);
            geometry.localPosition = p; geometry.localRotation = inRot;
            for (int i = 0; i < 9; i++) Box("Iron upright", new Vector3(-1.6f + i * 0.4f, 1.4f, 0), new Vector3(0.12f, 2.8f, 0.16f), 4, geometry);
            for (int i = 0; i < 4; i++) Box("Iron crossbar", new Vector3(0, 0.4f + i * 0.66f, 0), new Vector3(3.6f, 0.12f, 0.18f), 4, geometry);
            var collision = Box("Side portcullis collision", new Vector3(0, 1.4f, 0), new Vector3(3.6f, 2.8f, 0.2f), 4, geometry);
            collision.GetComponent<Renderer>().enabled = false; info.Collision = collision;
            Vector3 roofWinch = p + inRot * new Vector3(0, 6.75f, d / 2 - 1.1f); Transform wheel;
            Box("Side gate winch plinth", roofWinch + inRot * new Vector3(0, -0.56f, 0.12f), new Vector3(0.65f, 0.42f, 0.36f), 1, null, inRot);
            info.Handle = Winch("Side gate winch", roofWinch, inRot, -1, out wheel);
            var mover = info.Mover = Session.AddMover(id + "-portcullis", 0, 4.2f, 1.5f, 0, false,
                h => { geometry.localPosition = p + Vector3.up * (h * 3 / 4.2f); wheel.localRotation = inRot * Quaternion.AngleAxis(-h / 4.2f * 540, Vector3.forward); },
                () => collision.GetComponent<Collider>().bounds.Intersects(GameManager.Instance.PlayerObject.GetComponent<CharacterController>().bounds));
            MotionSound(geometry, mover, 4.2f, SoundClips.ActivateOpenGate, SoundClips.ActivateGrind);
            MotionSound(wheel, mover, 4.2f, SoundClips.ActivateRatchet, SoundClips.ActivateRatchet);
            Session.AddTrigger(info.Handle, id + "-winch", false, () => mover.Toggle());
            if (kind != SideGateTown) return;   // a dungeon fort's side gate stays shut until someone winds it up
            var clock = gameObject.AddComponent<FortGateClock>(); clock.Level = this; clock.Mover = mover;
            CopyGateBanners(p, inRot);
        }
        // A large barrier of rough boards nailed across the passage mouth (outside face); harder to break than winch planks.
        DungeonBreakable Barrier(string id, Vector3 p, Quaternion inRot, float d)
        {
            var root = new GameObject("Side gate barrier"); root.transform.SetParent(transform, false); movingGeometry.Add(root.transform);
            root.transform.localPosition = p + inRot * new Vector3(0, 0, -d / 2 + 0.35f); root.transform.localRotation = inRot;
            var hit = root.AddComponent<BoxCollider>(); hit.center = new Vector3(0, 2.2f, 0); hit.size = new Vector3(3.6f, 4.4f, 0.3f);
            foreach (float x in new[] { -1.2f, 0f, 1.2f })   // upright battens behind the boards
                Box("Barrier batten", new Vector3(x, 2.1f, 0.1f), new Vector3(0.16f, 4.2f, 0.1f), 2, root.transform).GetComponent<Collider>().enabled = false;
            for (int i = 0; i < 9; i++)
            {
                float tilt = ((i * 37) % 11 - 5) * 0.9f;   // rough, uneven boards
                Box("Barrier board", new Vector3(((i * 13) % 5 - 2) * 0.04f, 0.3f + i * 0.47f, 0), new Vector3(3.55f + (i % 3) * 0.12f, 0.36f, 0.06f), 2, root.transform, Quaternion.Euler(0, 0, tilt))
                    .GetComponent<Collider>().enabled = false;
            }
            Box("Barrier brace", new Vector3(0, 2.1f, -0.06f), new Vector3(0.16f, 4.6f, 0.06f), 2, root.transform, Quaternion.Euler(0, 0, 38)).GetComponent<Collider>().enabled = false;
            return Session.AddBarricade(root, id + "-barrier", 8, 14, "A barrier of heavy boards is nailed across the gateway.", 20);
        }
        // 0.9.3 (owner): a ladder standing in a flight of stairs (Rookwatch: a side gate ladder on the rampart stair's top
        // steps) is taken out; the stair already climbs there. Owner 2026-11-22: so is one climbing through a wall gallery (a tower
        // ladder on the face the gallery runs into) - cutting the deck for it left a hole the player fell through; the gallery leads there.
        public readonly List<string> RemovedLadders = new List<string>();
        void RemoveLaddersInStairs()
        {
            var stairs = GetComponentsInChildren<Renderer>(true).Where(r => r.enabled && r.name.IndexOf("stair", System.StringComparison.OrdinalIgnoreCase) >= 0 &&
                r.GetComponentInParent<DungeonLadder>() == null).Select(r => r.bounds).ToList();
            var galleries = GetComponentsInChildren<Renderer>().Where(r => r.enabled && r.name.StartsWith("Wall gallery")).Select(r => r.bounds).ToList();
            foreach (var ladder in GetComponentsInChildren<DungeonLadder>(true))
            {
                var parts = ladder.GetComponentsInChildren<Renderer>(true); if (parts.Length == 0) continue;
                var b = parts.Select(r => r.bounds).Aggregate((x, y) => { x.Encapsulate(y); return x; }); b.Expand(-0.06f);
                // The climb, as CutGalleriesAtLadders measures it: the ladder's width + 0.3 m each side, its back to 1 m in front.
                var lt = ladder.transform; float hw = ladder.Width / 2 + 0.3f; var climb = new Bounds(lt.TransformPoint(new Vector3(0, 0.3f, 0.02f)), Vector3.zero);
                foreach (var corner in new[] { new Vector3(-hw, 0.3f, 0.02f), new Vector3(hw, ladder.Height, 1.0f), new Vector3(-hw, ladder.Height, 1.0f), new Vector3(hw, 0.3f, 0.02f) }) climb.Encapsulate(lt.TransformPoint(corner));
                if (!stairs.Any(s => s.Intersects(b)) && !galleries.Any(g => g.Intersects(climb))) continue;
                RemovedLadders.Add(transform.InverseTransformPoint(ladder.transform.position).ToString());
                foreach (var g in SideGates) if (g.Ladder == ladder) g.Ladder = null;
                foreach (var g in PalisadeGates) if (g.Ladder == ladder) g.Ladder = null;
                TowerLadders.Remove(ladder); Ladders.Remove(ladder);
                if (KeepLadder == ladder) KeepLadder = null;
                if (BellLadder == ladder) BellLadder = null;
                ladder.gameObject.SetActive(false); Destroy(ladder.gameObject);
            }
            if (RemovedLadders.Count > 0) Debug.Log("[Forts] " + Plan.Source + ": ladders in stairs or galleries removed at " + string.Join(", ", RemovedLadders.ToArray()));
        }
        // The main gatehouse's outer banners, repeated at the same places on this gatehouse.
        void CopyGateBanners(Vector3 p, Quaternion inRot)
        {
            var main = MainGate; if (main == null || Plan.Decorations == null) return;
            Vector3 mp = Cell(main.X + main.Width / 2f, 0, main.Z + main.Depth / 2f); var mainRot = Quaternion.Euler(0, main.Yaw, 0);
            float reach = Mathf.Max(main.Width, main.Depth) * S / 2 + 1.5f;
            var copies = new List<FortDecoration>();
            foreach (var dec in Plan.Decorations.Where(x => !string.IsNullOrEmpty(x.BannerMaterial)))
            {
                Vector3 local = Quaternion.Inverse(mainRot) * (dec.Position - mp);
                if (Mathf.Abs(local.x) > reach || local.z > 0 || local.z < -reach) continue;   // outside face of the main gatehouse only
                copies.Add(new FortDecoration { Name = dec.Name, BannerMaterial = dec.BannerMaterial, Width = dec.Width, Position = p + inRot * local,
                    Yaw = dec.Yaw - main.Yaw + inRot.eulerAngles.y });
            }
            if (copies.Count > 0) Plan.Decorations = Plan.Decorations.Concat(copies).ToArray();
        }
    }
}
