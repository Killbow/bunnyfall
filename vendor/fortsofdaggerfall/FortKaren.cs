using System.Linq;
using DungeonSystems;
using DaggerfallWorkshop;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        const int KarenHarling = 11;
        const int KarenGold = 12;
        static float KarenRoofWest(Vector3 p, float width) { return p.x - width / 2 + 4.55f; }
        internal DungeonMover KarenVault { get; private set; }
        internal DungeonTrigger KarenVaultButton { get; private set; }

        void KarenBanner(Vector3 top, float width)
        {
            var bar = Box("Banner crossbar", top, new Vector3(width + 0.2f, 0.09f, 0.11f), 2);
            bar.GetComponent<Collider>().enabled = false;
            var cloth = Hang("karen_banner", DungeonArt.Texture("karen_banner"), top + Vector3.down * 0.045f, Vector3.back, width);
            AddSway(cloth, cloth.transform.position, transform.right, 2f, 4f, true);
        }

        void KarenRoof(Vector3 p, float w, float d, float roof)
        {
            float cornerHeight = roof - 5.3f;
            foreach (float side in new[] { -1f, 1f })
            {
                Box("Pink roof parapet", p + new Vector3(side * (w / 2 - 0.2f), roof + 0.55f, 0),
                    new Vector3(0.4f, 1.1f, d), KarenHarling);
                Box("Pink roof parapet", p + new Vector3(0, roof + 0.55f, side * (d / 2 - 0.2f)),
                    new Vector3(w - 0.8f, 1.1f, 0.4f), KarenHarling);
                Box("Karen gold roof trim", p + new Vector3(side * (w / 2 - 0.2f), roof + 0.91f, 0),
                    new Vector3(0.51f, 0.18f, d + 0.11f), KarenGold).GetComponent<Collider>().enabled = false;
                Box("Karen gold roof trim", p + new Vector3(0, roof + 0.91f, side * (d / 2 - 0.2f)),
                    new Vector3(w - 0.91f, 0.18f, 0.51f), KarenGold).GetComponent<Collider>().enabled = false;
            }
            foreach (float x in new[] { -1f, 1f })
                foreach (float z in new[] { -1f, 1f })
                {
                    Box("Karen gold corner trim", p + new Vector3(x * (w / 2 - 0.045f), cornerHeight / 2, z * (d / 2 - 0.045f)),
                        new Vector3(0.29f, cornerHeight, 0.29f), KarenGold).GetComponent<Collider>().enabled = false;
                    Vector3 turret = p + new Vector3(x * (w / 2 - 0.36f), 0, z * (d / 2 - 0.36f));
                    float crown = roof + (x == z ? 2.5f : 3.3f);
                    Prism("Corbelled turret base", turret, 0.56f, 12, 0, roof - 5.5f, roof - 3.8f, KarenHarling, false, topRadius: 1.63f);
                    Prism("Turret collar", turret, 1.71f, 12, 0, roof - 3.8f, roof - 3.59f, 1, false);
                    Prism("Pink bartizan", turret, 1.63f, 12, 0, roof - 3.59f, crown, KarenHarling, true);
                    Cone("Bartizan slate roof", turret, 1.85f, 12, 0, crown, crown + 3.5f);
                }
            // The main roof sits east of the roof stair and its open landing.
            const float rise = 4.45f;
            float westEave = KarenRoofWest(p, w), eastEave = p.x + w / 2;
            float halfSpan = (eastEave - westEave) / 2;
            Vector3 ridge = new Vector3(westEave + halfSpan, 0, p.z);
            float eaves = roof + 0.85f, length = d - 0.35f;
            float angle = Mathf.Atan2(rise, halfSpan) * Mathf.Rad2Deg;
            float slope = Mathf.Sqrt(halfSpan * halfSpan + rise * rise);
            BarracksGables(ridge, halfSpan * 2, length, eaves, rise, KarenHarling, "Pink keep gables");
            Box("Treasury roof west wall", new Vector3(westEave + 0.10f, roof + 0.38f, p.z),
                new Vector3(0.2f, 1.06f, length), KarenHarling);
            foreach (float side in new[] { -1f, 1f })
                Box("Main slate roof", ridge + new Vector3(side * halfSpan / 2, eaves + rise / 2, 0),
                    new Vector3(slope + 0.16f, 0.16f, length + 0.22f), RoofSurface, null, Quaternion.Euler(0, 0, -side * angle));
            Box("Gable chimney", ridge + new Vector3(0, eaves + rise - 0.75f, -length / 2 + 0.4f),
                new Vector3(1.28f, 4.25f, 0.82f), KarenHarling);
            Box("Chimney cap", ridge + new Vector3(0, eaves + rise + 1.4f, -length / 2 + 0.4f),
                new Vector3(1.5f, 0.24f, 1.02f), 1);
            // The tall stair tower breaks the skyline between the conical roofs.
            Vector3 tower = p + new Vector3(-w / 2 + 0.9f, 0, d / 2 - 3.6f);
            Box("Pink stair tower", tower + Vector3.up * (roof + 1.8f), new Vector3(3.1f, 4.2f, 3.4f), KarenHarling);
            Box("Stair tower crown", tower + Vector3.up * (roof + 3.9f), new Vector3(3.55f, 0.45f, 3.85f), 1);
            for (int i = -2; i <= 2; i++)
                foreach (float side in new[] { -1f, 1f })
                {
                    Box("Stair tower merlon", tower + new Vector3(i * 0.72f, roof + 4.42f, side * 1.73f), new Vector3(0.4f, 0.7f, 0.4f), KarenHarling);
                    Box("Stair tower merlon", tower + new Vector3(side * 1.59f, roof + 4.42f, i * 0.64f), new Vector3(0.4f, 0.7f, 0.4f), KarenHarling);
                }
            Cone("Stair tower slate cap", tower, 1.05f, 12, 0, roof + 4.1f, roof + 6.2f);
            KarenFlag(tower + Vector3.up * (roof + 6.15f));
            KarenFlag(p + new Vector3(w / 2 - 0.36f, roof + 6.75f, -d / 2 + 0.36f));
            foreach (float side in new[] { -1f, 1f })
                KarenBanner(p + new Vector3(side * 2.85f, 5.5f, -d / 2 - 0.14f), 1f);

            var gate = Plan.Buildings.Single(b => b.Step == Plan.MainGateStep);
            Vector3 entrance = Cell(gate.X + gate.Width / 2f, 5.45f, gate.Z);
            foreach (float side in new[] { -1f, 1f })
                KarenBanner(entrance + new Vector3(side * 2.85f, 0, -0.16f), 1.15f);
        }

        void KarenFlag(Vector3 basePoint)
        {
            var pole = Box("Karen flagpole", basePoint + Vector3.up * 0.95f, new Vector3(0.09f, 1.9f, 0.09f), 2);
            pole.GetComponent<Collider>().enabled = false;
            DungeonArt.Flag("Karen flag", transform, "karen_flag", basePoint + new Vector3(0.04f, 1.85f, 0), 1.8f);
        }

        void KarenRooms(Vector3 p, float east, float south, float north, Vector3 landing)
        {
            const float ground = 0.06f;
            var throne = DungeonArt.Throne("Karen's throne", transform, true);
            Throne = throne;
            throne.transform.localPosition = new Vector3(p.x, ground, north - 1.15f);
            throne.transform.localRotation = Quaternion.Euler(0, 180, 0);
            var carpet = Box("Audience hall carpet", p + Vector3.up * 0.071f, new Vector3(2.1f, 0.02f, north - south - 2.6f), 2);
            carpet.GetComponent<Collider>().enabled = false;
            var material = DungeonArt.Material(DungeonArt.Carpet());
            carpet.GetComponent<Renderer>().sharedMaterial = material;
            owned.Add(material);
            var mesh = carpet.GetComponent<MeshFilter>().sharedMesh;
            mesh.uv = mesh.vertices.Select(v => new Vector2(v.x + 0.5f, (v.z + 0.5f) * carpet.transform.localScale.z / 2.1f)).ToArray();
            foreach (float side in new[] { -1f, 1f })
            {
                PlaceFlat("Audience hall brazier", 210, 0, new Vector3(p.x + side * 2.5f, 0.22f, north - 1.3f), transform);
                KarenBanner(new Vector3(p.x + side * 1.65f, 3.8f, north - 0.13f), 1f);
                GuardPosts.Add(new Vector4(p.x + side * 2.7f, ground, south - 1.35f, 180));
                GuardPosts.Add(new Vector4(p.x + side * 3.6f, ground, south - 4.8f, float.NaN));
            }
            OrcWoman = PlaceFlat("Karen's orc attendant", OrcWomanArchive, OrcWomanRecord,
                new Vector3(east - 0.9f, ground, north - 3.2f), transform);
            GreatBed(new Vector3(east - 2.4f, landing.y, p.z + 1f), "Karen's bed");
            PlaceModel("Karen's wardrobe", 41003, new Vector3(east - 0.85f, landing.y, south + 1.1f), 1.55f, 270, transform);
            PlaceFlat("Bedchamber candle", 210, 21, new Vector3(east - 0.9f, landing.y, north - 0.8f), transform);
            KarenUpperRooms(p, east, south, north);
            NobleRoute = new[]
            {
                new Vector3(p.x + 0.8f, landing.y, north - 0.48f),
                new Vector3(landing.x, landing.y, north - 0.48f),
                landing,
                KeepFoot,
                new Vector3(KeepFoot.x, ground, south + 0.53f),
                new Vector3(p.x, ground, south + 0.53f),
                throne.transform.localPosition + Vector3.back * 1.2f,
            };
        }

        void KarenUpperRooms(Vector3 p, float east, float south, float north)
        {
            float barracks = KeepLevel(2), treasury = KeepLevel(3);
            foreach (float z in new[] { p.z - 3.4f, p.z - 0.9f, p.z + 1.6f })
                PlaceAlong("Orc barracks bunk", 41000, new Vector3(east - 1.45f, barracks, z), 2.25f, false, transform);
            Dining("Orc barracks", new Vector3(p.x + 0.65f, barracks, p.z + 2.3f), 2.1f, true, 2);
            PlaceFlat("Barracks spear rack", 211, 14, new Vector3(east - 0.7f, barracks, north - 0.9f), transform);
            GuardPosts.Add(new Vector4(p.x + 0.65f, barracks, south + 2.1f, 180));
            GuardPosts.Add(new Vector4(east - 2.8f, barracks, north - 1.35f, 270));

            for (int i = 0; i < 2; i++)
            {
                var pile = DungeonArt.TreasurePile("Karen's treasury display", transform, LocationId + i);
                pile.transform.localPosition = new Vector3(east - 1.55f, treasury, p.z - 1.7f + i * 2.4f);
                TreasurePiles.Add(pile);
            }
            ThroneLootSpots.Add(new Vector3(p.x + 1f, treasury, south + 1.4f));
            ThroneLootSpots.Add(new Vector3(p.x + 3.85f, treasury, p.z - 3.3f));
            ThroneLootSpots.Add(new Vector3(east - 1.45f, treasury, p.z + 3.2f));
            PlaceFlat("Treasury brazier", 210, 0, new Vector3(p.x + 1.6f, treasury, p.z + 2f), transform);
            float x = p.x + 3.4f, front = north - 1.25f;
            // The slab slides into the adjoining panelling. The keep wall is the back of the recess.
            var panel = MovingPart("Karen's hidden panel", new Vector3(x, treasury + 1.12f, front));
            var slab = Box("Treasury sliding panel", Vector3.zero, new Vector3(1.9f, 2.24f, 0.23f), 1, panel);
            Box("Treasury panelling", new Vector3(x + 1.94f, treasury + 1.12f, front - 0.14f), new Vector3(1.98f, 2.24f, 0.24f), 1);
            foreach (float end in new[] { x - 1.03f, x + 2.99f })
                Box("Treasury recess end", new Vector3(end, treasury + 1.12f, (front + north) / 2),
                    new Vector3(0.18f, 2.24f, north - front), 1);
            Vector3 cap = new Vector3(x + 0.97f, treasury + 2.27f, (front + north) / 2);
            Box("Treasury panelling cap", cap, new Vector3(3.98f, 0.14f, north - front + 0.35f), 1);
            PlaceFlat("Treasury candelabra", 210, 5, cap + new Vector3(-0.97f, 0.07f, 0), transform);
            Vector3 closed = panel.localPosition;
            KarenVault = Session.AddMover("karen-treasury-panel", 0, 1.92f, 0.9f, 0, false, v => panel.localPosition = closed + Vector3.right * v);
            MotionSound(slab.GetComponent<Collider>(), KarenVault, 1.92f, SoundClips.DungeonDoorOpen, SoundClips.DungeonDoorClose);
            var button = Box("Loose stone in the treasury", new Vector3(east - 0.045f, treasury + 1.22f, south + 1.25f), new Vector3(0.13f, 0.18f, 0.22f), KarenHarling);
            var buttonAudio = AudioAt(button.transform);
            KarenVaultButton = Session.AddTrigger(button, "karen-treasury-stone", true, () =>
            {
                buttonAudio.PlayOneShot(SoundClips.ButtonClick);
                KarenVault.OpenPermanently();
                Chest(new Vector3(x, treasury, north - 0.53f), 750);
            });
        }
    }
}
