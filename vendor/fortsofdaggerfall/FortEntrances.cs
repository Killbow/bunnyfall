using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    // 0.20.0 (owner 2026-11-16): dungeon entrances of the new forts. "If a fort has an actual dungeon, ... make it seem like the
    // residents above try to contain what's inside by placing breakable wooden planks, nailed against the entrance ... vary the
    // type of dungeon entrances. Maybe a fort was built around an actual ruin with an entrance to its interior dungeon, some
    // forts may have a crypt mausoleum within it." Plan fields: Entrance ("Keep" trapdoor, "Mausoleum", "Ruin" vault), Sealed
    // (nailed boards, a Dungeon Systems barricade), SurfaceType (the garrison's kind; the location's own dungeon type is the
    // cellar's, so what lives below differs from what holds the walls).
    public partial class FortLevel
    {
        public string EntranceStyle { get; private set; }
        public DungeonBreakable CellarBoards { get; private set; }
        public Transform CellarBoardsGeometry { get; private set; }
        public GameObject EntranceStructure { get; private set; }

        // A free court spot for a free-standing entrance, facing the courtyard's middle; false when none fits.
        bool EntranceSpot(Vector3 size, out Vector3 at, out float yaw)
        {
            at = Vector3.zero; yaw = 0;
            var keep = Plan.Buildings.First(b => b.Kind == 38);
            Vector3 k = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f);
            var tries = new System.Collections.Generic.List<Vector3>();
            for (float x = -HalfX + 7; x <= HalfX - 7; x += 2f)
                for (float z = -HalfZ + 7; z <= HalfZ - 7; z += 2f) tries.Add(new Vector3(x, 0, z));
            foreach (var p in tries.OrderBy(q => -Vector3.Distance(q, Courtyard) * 0.3f + Mathf.Abs(Vector3.Distance(q, k) - 12)))
            {
                if (Vector3.Distance(p, k) < 8 || Vector3.Distance(p, Courtyard) < 7) continue;
                if (Plan.Paths.Any(q => DistanceToSegment(p, q.Start, q.End) < Mathf.Max(size.x, size.z) / 2 + 1.6f)) continue;
                if (!Clear(p + Vector3.up * (size.y / 2 + 0.15f), size + new Vector3(1.2f, 0, 1.2f))) continue;
                Vector3 face = Vector3.zero - p; face.y = 0;   // the door looks back towards the middle of the court
                at = p; yaw = Mathf.Atan2(face.x, face.z) * Mathf.Rad2Deg; return true;
            }
            return false;
        }

        // Returns false when this plan uses the old keep trapdoor unchanged.
        bool BuildStyledEntrance(FortBuilding keep)
        {
            string style = string.IsNullOrEmpty(Plan.Entrance) ? "Keep" : Plan.Entrance;
            if (style == "Keep" && !Plan.Sealed) return false;
            Vector3 at = Vector3.zero; float yaw = 0;
            if (style != "Keep" && !EntranceSpot(style == "Mausoleum" ? new Vector3(4.6f, 4.2f, 5.6f) : new Vector3(5.4f, 3.0f, 5.0f), out at, out yaw)) style = "Keep";
            EntranceStyle = style;
            if (style == "Keep")
            {
                float w = keep.Width * S, d = keep.Depth * S;
                Vector3 p = Cell(keep.X + keep.Width / 2f, 0, keep.Z + keep.Depth / 2f) + new Vector3(-w / 2 + 4.5f, 0, -d / 2 + 5.1f);
                var hatch = new GameObject("Cellar entrance"); hatch.transform.SetParent(transform, false); hatch.transform.localPosition = p;
                movingGeometry.Add(hatch.transform);
                Box("Cellar hatch frame", Vector3.up * 0.075f, new Vector3(1.7f, 0.07f, 1.7f), 1, hatch.transform).GetComponent<Collider>().enabled = false;
                CellarDoor = Box("Cellar trapdoor", Vector3.up * 0.12f, new Vector3(1.3f, 0.06f, 1.3f), 2, hatch.transform);
                // 0.21.0 (owner playtest 2026-11-16): a thin door box at the trapdoor. DFU looks for a door on the clicked object's parents,
                // and the nailed boards above are a child of this hatch: a tall box took a blow or click on them as a use of the door.
                EntranceDoor(hatch.transform, Vector3.up * 0.12f, new Vector3(1.5f, 0.14f, 1.5f));
                PlaceFlat("Cellar lantern", 210, 21, p + new Vector3(1.3f, 0, 0.6f), hatch.transform);
                // Boards nailed flat across the hatch, held down by a heavy beam.
                if (Plan.Sealed) Boards(hatch.transform, new Vector3(0, 0.22f, 0), new Vector3(1.9f, 0.12f, 1.9f), true);
                return true;
            }
            var root = new GameObject(style == "Mausoleum" ? "Old mausoleum" : style == "Mine" ? "Mine adit" : "Ruined vault"); root.transform.SetParent(transform, false);
            root.transform.localPosition = at; root.transform.localRotation = Quaternion.Euler(0, yaw + 180, 0);   // local -z faces the court
            movingGeometry.Add(root.transform); EntranceStructure = root;
            if (style == "Mausoleum") Mausoleum(root.transform); else if (style == "Mine") MineAdit(root.transform); else RuinVault(root.transform);
            return true;
        }
        void EntranceDoor(Transform root, Vector3 centre, Vector3 size)
        {
            var doors = root.gameObject.AddComponent<DaggerfallStaticDoors>();
            doors.Doors = new[] { new StaticDoor
            {
                doorType = DoorTypes.DungeonEntrance, buildingMatrix = Matrix4x4.identity, ownerPosition = root.position,
                ownerRotation = root.rotation, centre = centre, size = size, normal = Vector3.back
            } };
        }
        // Planks nailed across the way down (a Dungeon Systems barricade: break, pry or pick it off).
        void Boards(Transform root, Vector3 centre, Vector3 cover, bool flat)
        {
            var boards = new GameObject("Nailed cellar boards"); boards.transform.SetParent(root, false); boards.transform.localPosition = centre;
            boards.AddComponent<BoxCollider>().size = cover; CellarBoardsGeometry = boards.transform;
            const int n = 5;
            for (int i = 0; i < n; i++)
            {
                float u = (i - (n - 1) / 2f) / n;
                var plank = flat ? Box("Nailed board", new Vector3(u * cover.x, 0, 0), new Vector3(cover.x / n - 0.04f, 0.05f, cover.z * 0.98f), 2, boards.transform, Quaternion.Euler(0, (i % 2) * 4 - 2, 0))
                                 : Box("Nailed board", new Vector3(0, u * cover.y, 0), new Vector3(cover.x * 1.02f, cover.y / n - 0.05f, 0.06f), 2, boards.transform, Quaternion.Euler(0, 0, (i % 2) * 6 - 3));
                plank.GetComponent<Collider>().enabled = false;
            }
            var beam = flat ? Box("Nailed board beam", new Vector3(0, 0.05f, 0), new Vector3(0.2f, 0.12f, cover.z * 1.15f), 2, boards.transform, Quaternion.Euler(0, 40, 0))
                            : Box("Nailed board beam", new Vector3(0, 0, -0.05f), new Vector3(cover.x * 1.25f, 0.18f, 0.12f), 2, boards.transform, Quaternion.Euler(0, 0, 32));
            beam.GetComponent<Collider>().enabled = false;
            // 1.0.5 (owner round 5: Daedric boards could not be broken, a click went straight down): DFU takes a click on anything
            // under a DaggerfallStaticDoors as a use of the door when the hit lies in the door's box, which it tests as a world-axis
            // box - turned entrances caught the boards. The boards hang off the fort instead (same place, kept out of the batch).
            boards.transform.SetParent(transform, true); movingGeometry.Add(boards.transform);
            CellarBoards = Session.AddBarricade(boards, "cellar-boards", 7, 10, "Boards are nailed fast over the way down. Whoever holds this fort wants what is below kept there.", 10);
        }

        // A small stone mausoleum: plinth, walls, a corniced roof with a low pyramid, a dark doorway with an iron door.
        void Mausoleum(Transform root)
        {
            const float w = 4.2f, d = 5.2f, h = 3.2f, door = 1.4f, doorH = 2.3f;
            Box("Mausoleum plinth", new Vector3(0, 0.15f, 0), new Vector3(w + 0.5f, 0.3f, d + 0.5f), 1, root);
            Box("Mausoleum step", new Vector3(0, 0.08f, -d / 2 - 0.55f), new Vector3(2.2f, 0.16f, 0.7f), 1, root);
            Box("Mausoleum back wall", new Vector3(0, 0.3f + h / 2, d / 2 - 0.25f), new Vector3(w, h, 0.5f), 0, root);
            foreach (float s in new[] { -1f, 1f })
            {
                Box("Mausoleum side wall", new Vector3(s * (w / 2 - 0.25f), 0.3f + h / 2, 0), new Vector3(0.5f, h, d), 0, root);
                Box("Mausoleum front pier", new Vector3(s * (door / 2 + (w / 2 - door / 2) / 2), 0.3f + h / 2, -d / 2 + 0.25f), new Vector3(w / 2 - door / 2, h, 0.5f), 0, root);
                Box("Mausoleum pilaster", new Vector3(s * (w / 2 - 0.1f), 0.3f + h / 2, -d / 2 - 0.05f), new Vector3(0.36f, h + 0.1f, 0.2f), 1, root);
            }
            Box("Mausoleum lintel", new Vector3(0, 0.3f + doorH + (h - doorH) / 2, -d / 2 + 0.25f), new Vector3(door + 0.02f, h - doorH, 0.5f), 1, root);
            Box("Mausoleum roof slab", new Vector3(0, 0.3f + h + 0.15f, 0), new Vector3(w + 0.4f, 0.3f, d + 0.4f), 1, root);
            var pyramid = Cone("Mausoleum roof", Vector3.zero, (w + 0.2f) / 2 * 1.41f, 4, 45, 0.3f + h + 0.3f, 0.3f + h + 1.6f); pyramid.transform.SetParent(root, false);
            Box("Mausoleum dark", new Vector3(0, 0.3f + doorH / 2, -d / 2 + 0.55f), new Vector3(door, doorH, 0.06f), 6, root).GetComponent<Collider>().enabled = false;
            CellarDoor = Box("Mausoleum iron door", new Vector3(0, 0.3f + doorH / 2, -d / 2 + 0.3f), new Vector3(door - 0.06f, doorH - 0.04f, 0.08f), 4, root);
            EntranceDoor(root, new Vector3(0, 0.3f + doorH / 2, -d / 2 + 0.3f), new Vector3(door + 0.1f, doorH, 0.6f));
            if (Plan.Sealed) Boards(root, new Vector3(0, 0.3f + doorH / 2, -d / 2 - 0.02f), new Vector3(door + 0.5f, doorH * 0.9f, 0.2f), false);
        }

        // Forts 200 orc strongholds: the mine the orcs work (not boarded): a rock mound, a timber-framed adit, a cart rail running in.
        void MineAdit(Transform root)
        {
            const float w = 5.0f, d = 4.6f, mouth = 1.9f, mouthH = 2.3f;
            Box("Mine rock mound", new Vector3(0, 1.3f, 0.5f), new Vector3(w, 2.6f, d - 0.6f), 10, root, Quaternion.Euler(-6, 0, 3));
            Box("Mine rock shoulder", new Vector3(-1.4f, 2.4f, 1.0f), new Vector3(2.6f, 1.6f, 2.6f), 10, root, Quaternion.Euler(8, 30, -6));
            foreach (float s in new[] { -1f, 1f })
                Box("Mine timber post", new Vector3(s * (mouth / 2 + 0.15f), mouthH / 2, -d / 2 + 0.15f), new Vector3(0.3f, mouthH, 0.3f), 2, root);
            Box("Mine timber lintel", new Vector3(0, mouthH + 0.15f, -d / 2 + 0.15f), new Vector3(mouth + 0.9f, 0.3f, 0.34f), 2, root);
            Box("Mine mouth dark", new Vector3(0, mouthH / 2, -d / 2 + 0.6f), new Vector3(mouth, mouthH, 0.06f), 6, root).GetComponent<Collider>().enabled = false;
            foreach (float s in new[] { -1f, 1f })
                Box("Mine cart rail", new Vector3(s * 0.45f, 0.04f, -d / 2 - 1.3f), new Vector3(0.08f, 0.08f, 2.8f), 4, root).GetComponent<Collider>().enabled = false;
            for (int i = 0; i < 4; i++)
                Box("Mine rail sleeper", new Vector3(0, 0.02f, -d / 2 - 0.2f - i * 0.75f), new Vector3(1.3f, 0.05f, 0.22f), 2, root).GetComponent<Collider>().enabled = false;
            PlaceFlat("Mine lantern", 210, 21, root.localPosition + root.localRotation * new Vector3(mouth / 2 + 0.6f, 0, -d / 2 - 0.3f), root);   // fort-local
            CellarDoor = Box("Mine door", new Vector3(0, mouthH / 2, -d / 2 + 0.5f), new Vector3(mouth - 0.1f, mouthH - 0.1f, 0.08f), 2, root);
            EntranceDoor(root, new Vector3(0, mouthH / 2, -d / 2 + 0.5f), new Vector3(mouth + 0.1f, mouthH, 0.6f));
        }

        // The ruin the fort was built round: a half-buried vault with a broken arch, steps down to a dark mouth.
        void RuinVault(Transform root)
        {
            const float w = 4.6f, d = 4.4f, mouth = 1.6f, mouthH = 2.1f;
            Box("Vault mound", new Vector3(0, 0.9f, 0.4f), new Vector3(w, 1.8f, d - 0.8f), 0, root, Quaternion.Euler(-4, 0, 2));
            Box("Vault back", new Vector3(0, 1.5f, d / 2 - 0.4f), new Vector3(w - 0.4f, 3.0f, 0.8f), 0, root, Quaternion.Euler(0, 0, -3));
            foreach (float s in new[] { -1f, 1f })
            {
                float tall = s < 0 ? 2.9f : 2.2f;   // one pier broken lower than the other
                Box("Vault pier", new Vector3(s * (mouth / 2 + 0.35f), tall / 2, -d / 2 + 0.35f), new Vector3(0.7f, tall, 0.7f), 0, root);
                Box("Vault rubble", new Vector3(s * (mouth / 2 + 1.3f), 0.25f, -d / 2 - 0.4f), new Vector3(0.8f, 0.5f, 0.6f), 0, root, Quaternion.Euler(8, s * 25, 6));
            }
            Box("Vault broken arch", new Vector3(-0.25f, mouthH + 0.35f, -d / 2 + 0.35f), new Vector3(mouth + 0.9f, 0.5f, 0.7f), 1, root, Quaternion.Euler(0, 0, -7));
            Box("Vault mouth dark", new Vector3(0, mouthH / 2, -d / 2 + 0.75f), new Vector3(mouth, mouthH, 0.06f), 6, root).GetComponent<Collider>().enabled = false;
            for (int i = 0; i < 3; i++)
                Box("Vault step", new Vector3(0, (2 - i) * 0.05f + 0.04f, -d / 2 - 0.25f - i * 0.45f), new Vector3(mouth + 0.3f, 0.08f + (2 - i) * 0.1f, 0.45f), 1, root);
            CellarDoor = Box("Vault door", new Vector3(0, mouthH / 2, -d / 2 + 0.6f), new Vector3(mouth - 0.1f, mouthH - 0.1f, 0.08f), 2, root);
            EntranceDoor(root, new Vector3(0, mouthH / 2, -d / 2 + 0.6f), new Vector3(mouth + 0.1f, mouthH, 0.6f));
            if (Plan.Sealed) Boards(root, new Vector3(0, mouthH / 2, -d / 2 + 0.05f), new Vector3(mouth + 0.6f, mouthH * 0.9f, 0.2f), false);
        }
    }
}
