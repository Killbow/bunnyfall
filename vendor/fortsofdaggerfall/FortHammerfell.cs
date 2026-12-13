using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        void DesertTexture(int kind, ref int archive, ref int record)
        {
            // Native desert castle stone, city adobe, plaster and terrain from TEXTURE.009/.012/.039/.002.
            switch (kind)
            {
                case 0:
                    archive = Plan.DesertPalette == "Limestone" ? 39 : Plan.DesertPalette == "Sandstone" ? 17 : 12;
                    record = Plan.DesertPalette == "Sandstone" ? 0 : 1;
                    break;
                case 1:
                    archive = Plan.DesertPalette == "Clay" ? 14 : 9;
                    record = 1;
                    break;
                case 3:
                    archive = 2; record = 2;
                    break;
                case 6:
                    archive = Plan.DesertPalette == "Clay" ? 58 : 39; record = 1;
                    break;
                case 9:
                    archive = Plan.Special == "MagesRetreat" ? 62 : Plan.DesertPalette == "Clay" ? 58 : 39;
                    record = Plan.Special == "MagesRetreat" ? 1 : 0;
                    break;
            }
        }

        void DesertPortal(Vector3 mouth, Quaternion turn, float width, float height)
        {
            float span = width / 2 + 0.27f;
            foreach (float side in new[] { -1f, 1f })
            {
                Box("Sandstone gate pilaster", mouth + turn * new Vector3(side * span, height * 0.51f, -0.16f),
                    new Vector3(0.48f, height + 0.2f, 0.44f), 1, null, turn).GetComponent<Collider>().enabled = false;
                Box("Gate plinth", mouth + turn * new Vector3(side * (span + 0.1f), 0.23f, -0.23f),
                    new Vector3(0.61f, 0.47f, 0.56f), 6, null, turn).GetComponent<Collider>().enabled = false;
            }
            Box("Recessed sandstone lintel", mouth + turn * new Vector3(0, height + 0.27f, -0.14f),
                new Vector3(width + 1.04f, 0.34f, 0.43f), 1, null, turn).GetComponent<Collider>().enabled = false;
            for (int i = -2; i <= 2; i++)
                Box("Terracotta gate dentil", mouth + turn * new Vector3(i * (width / 5), height + 0.57f, -0.21f),
                    new Vector3(0.34f, 0.22f, 0.28f), 6, null, turn).GetComponent<Collider>().enabled = false;
        }

        void DesertCanopy(string name, Vector3 centre, float radius, float floor, float eaves, Func<Vector3, bool> passage)
        {
            for (int i = 0; i < 8; i++)
            {
                Vector3 post = Around(centre, radius - 0.33f, i * 45 + 22.5f, (eaves + floor) / 2);
                if (passage(post)) continue;
                Box(name + " pier", post, new Vector3(0.33f, eaves - floor, 0.33f), 1);
            }
            Prism(name + " cornice", centre, radius + 0.14f, 20, 0, eaves - 0.16f, eaves, 1, false);
            Disc(name + " soffit", centre, radius + 0.12f, 20, 0, eaves - 0.16f, 2, false);
            DesertDome(name + " dome", centre, radius, eaves, radius * 0.56f);
        }

        void DesertDome(string name, Vector3 centre, float radius, float y, float height)
        {
            const int sides = 20, rings = 6;
            var vertices = new List<Vector3>();
            var uv = new List<Vector2>();
            var triangles = new List<int>();
            for (int ring = 0; ring <= rings; ring++)
            {
                float angle = ring * Mathf.PI / (2 * rings);
                float r = radius * Mathf.Cos(angle), level = y + height * Mathf.Sin(angle);
                for (int i = 0; i <= sides; i++)
                {
                    vertices.Add(Around(centre, r, 360f * i / sides, level));
                    uv.Add(new Vector2(i * radius * Mathf.PI / sides, height * ring / rings / VerticalTile(RoofSurface)));
                    if (i == 0 || ring == 0) continue;
                    int a = vertices.Count - 2, b = a - sides - 1;
                    triangles.AddRange(new[] { b, a, a + 1, b, a + 1, b + 1 });
                }
            }
            MeshObject(name, vertices, uv, triangles, RoofSurface, false);
        }

        void BuildDesertKeep(Vector3 c, float w, float d, float roof)
        {
            // Add height on the east half, away from the keep's alternating west stair flights.
            var east = c + Vector3.right * (w * 0.29f);
            switch (Plan.DesertRoof)
            {
                case "Domes":
                    DesertCanopy("Observatory pavilion", east, 2.65f, roof, roof + 3.2f, _ => false);
                    foreach (float side in new[] { -1f, 1f })
                        DesertDome("Observatory flanking cupola", east + Vector3.forward * (side * (d / 2 - 0.72f)), 1.0f, roof + 0.14f, 0.8f);
                    break;
                case "Minarets":
                    foreach (float side in new[] { -1f, 1f })
                    {
                        var at = east + Vector3.forward * (side * (d / 2 - 1.62f));
                        float top = roof + (side > 0 ? 7.2f : 5.8f);
                        Prism("Minaret shaft", at, 1.18f, 16, 0, roof, top - 1.55f, 0, false, topRadius:0.84f);
                        DesertCanopy("Minaret lantern", at, 0.95f, top - 1.55f, top, _ => false);
                    }
                    break;
                case "Pylons":
                case "Kasbah":
                    foreach (float side in new[] { -1f, 1f })
                    {
                        var at = east + Vector3.forward * (side * (d / 2 - 1.65f));
                        bool tall = Plan.DesertRoof == "Pylons";
                        float top = roof + (tall ? (side > 0 ? 7.8f : 6.35f) : 4.3f);
                        Prism(tall ? "Battered keep pylon" : "Kasbah corner tower", at, 1.75f, 4, 45,
                            roof, top, 0, false, topRadius:tall ? 1.05f : 1.46f);
                        Prism("Tower cap band", at, tall ? 1.24f : 1.62f, 4, 45, top, top + 0.28f, 1, true);
                    }
                    break;
                case "Arcade":
                    DesertPergola("Keep roof gallery", east, roof, 2.35f, d - 3.7f);
                    break;
                case "Beacon":
                    DesertPergola("Signal watch", east + Vector3.forward * (d / 2 - 1.7f), roof, 2.55f, 2.55f);
                    PlaceFlat("Roof beacon", 210, 0, east + new Vector3(0, roof, d / 2 - 1.7f), transform);
                    break;
                case "Terraced":
                    // East-side terraces fit inside the roof and preserve its north-south walking lane.
                    for (int step = 0; step < 3; step++)
                        Box("Setback mudbrick crown", east + new Vector3(0, roof + 0.46f + step * 0.9f, d * 0.26f),
                            new Vector3(3.1f - step * 0.65f, 0.9f, 3.5f - step * 0.75f), step == 2 ? 1 : 0);
                    break;
                case "Riven":
                    Box("Surviving high wall", east + new Vector3(1.45f, roof + 1.45f, d * 0.28f),
                        new Vector3(0.58f, 2.9f, 3.35f), 0);
                    Box("Fractured wall end", east + new Vector3(1.46f, roof + 0.75f, d * 0.28f - 2.2f),
                        new Vector3(0.58f, 1.5f, 0.99f), 1);
                    break;
                case "Parapet":
                    foreach (float side in new[] { -1f, 1f })
                        Box("Stepped adobe roof pier", east + new Vector3(0, roof + 0.88f, side * (d/2 - 1.28f)),
                            new Vector3(2.25f, 1.76f, 1.28f), 0);
                    break;
            }
            if (Plan.Special == "MagesRetreat" || Plan.Special == "FightersRetreat")
                foreach (float side in new[] { -1f, 1f })
                {
                    GuardPosts.Add(new Vector4(c.x + side * 2.25f, 0.06f, c.z - d / 2 - 1.15f, 180));
                    GuardPosts.Add(new Vector4(c.x + side * 2.25f, 0.06f, c.z - d / 2 - 4.3f, float.NaN));
                }
        }

        void DesertPergola(string name, Vector3 p, float floor, float width, float length)
        {
            foreach (float x in new[] { -1f, 1f })
                foreach (float z in new[] { -1f, 1f })
                    Box(name + " post", p + new Vector3(x * (width/2 - 0.18f), floor + 1.25f, z * (length/2 - 0.18f)),
                        new Vector3(0.26f, 2.5f, 0.26f), 2);
            Box(name + " shade", p + Vector3.up * (floor + 2.58f), new Vector3(width, 0.16f, length), 2);
        }

        void BuildDesertYard(string style, Vector3 p)
        {
            if (style == "Cistern" || style == "Oasis")
            {
                Box("Cistern water", p + Vector3.up * 0.15f, new Vector3(3.35f, 0.28f, 1.75f), 7);
                foreach (float side in new[] { -1f, 1f })
                {
                    Box("Cistern long coping", p + new Vector3(0, 0.28f, side * 1.05f), new Vector3(3.95f, 0.54f, 0.34f), 1);
                    Box("Cistern end coping", p + new Vector3(side * 1.8f, 0.28f, 0), new Vector3(0.34f, 0.54f, 1.75f), 1);
                }
                if (style == "Cistern") DesertPergola("Cistern awning", p, 0, 4.25f, 3.1f);
                else PlaceFlat("Oasis date palm", 503, 13, p + new Vector3(-2.13f, 0, 1.05f), transform);
                return;
            }
            if (style == "Signal")
            {
                DesertPergola("Signal bell shelter", p, 0, 3.25f, 2.55f);
                var pivot = DungeonArt.Bell("Desert signal bell", transform, p + Vector3.up * 2.47f, 0.28f);
                var bell = pivot.gameObject.AddComponent<DungeonBell>();
                bell.Clip = DungeonArt.Sound("bell-toll.ogg");
                Session.AddBellPull(pivot.Find("Desert signal bell body").gameObject, "desert-signal", bell);
                return;
            }
            if (style == "Observatory")
            {
                Prism("Transit instrument plinth", p, 0.88f, 8, 22.5f, 0, 0.95f, 1, true);
                var arm = MovingPart("Transit instrument", p + Vector3.up * 1.08f);
                Box("Transit instrument pointer", Vector3.forward * 0.46f, new Vector3(0.16f, 0.19f, 1.63f), 4, arm);
                var mover = Session.AddMover("desert-transit", 0, 90, 32, 0, false, angle => arm.localRotation = Quaternion.Euler(0, angle, 0));
                var knob = Box("Turn the transit instrument", p + new Vector3(0, 0.82f, -1.26f), new Vector3(0.37f, 0.38f, 0.37f), 4);
                MotionSound(arm, mover, 90, SoundClips.ActivateGears, SoundClips.ActivateGears);
                Session.AddTrigger(knob, "desert-transit-knob", false, () => { Click(knob.transform); mover.Toggle(); DaggerfallUI.AddHUDText("The transit arm turns."); });
                return;
            }
            if (style == "Hoist")
            {
                Box("Hoist upper landing", p + new Vector3(0, 1.57f, 0.92f), new Vector3(2.65f, 3.14f, 1.55f), 0);
                foreach (float side in new[] { -1f, 1f })
                    Box("Hoist guide", p + new Vector3(side * 1.25f, 1.8f, -0.93f), new Vector3(0.20f, 3.6f, 0.25f), 2);
                var deck = MovingPart("Hoist carriage", p + new Vector3(0, 0.10f, -0.91f));
                Box("Hoist deck", Vector3.zero, new Vector3(2.22f, 0.14f, 1.96f), 2, deck);
                var lever = Box("Travel lever", new Vector3(0.88f, 0.88f, 0.7f), new Vector3(0.15f, 0.34f, 0.16f), 4, deck);
                var lift = Session.AddPlatform("desert-hoist", deck, Vector3.up * 2.97f, 1.1f);
                var winch = AudioAt(deck);
                Session.AddTrigger(lever, "desert-hoist-travel", false, () => { Click(lever.transform); winch.PlayOneShot(SoundClips.ActivateRatchet); lift.Motion.Toggle(); });
                var lower = Box("Lower hoist call", p + new Vector3(-1.25f, 0.95f, -1.10f), new Vector3(0.28f, 0.35f, 0.20f), 4);
                Session.AddTrigger(lower, "desert-hoist-lower", false, () => { Click(lower.transform); winch.PlayOneShot(SoundClips.ActivateRatchet); lift.Motion.MoveTo(0, 1.1f); });
                var upper = Box("Upper hoist call", p + new Vector3(-1.25f, 3.82f, -0.98f), new Vector3(0.28f, 0.35f, 0.20f), 4);
                Session.AddTrigger(upper, "desert-hoist-upper", false, () => { Click(upper.transform); winch.PlayOneShot(SoundClips.ActivateRatchet); lift.Motion.MoveTo(2.97f, 1.1f); });
                return;
            }
            if (style == "Seal" || style == "PressureSeal" || style == "Barricade")
            {
                Box("Sealed reliquary back", p + new Vector3(0, 0.83f, 1.1f), new Vector3(3.05f, 1.66f, 0.31f), 0);
                foreach (float side in new[] { -1f, 1f })
                    Box("Reliquary cheek", p + new Vector3(side * 1.39f, 0.83f, 0.15f), new Vector3(0.27f, 1.66f, 1.6f), 0);
                Box("Reliquary capstone", p + new Vector3(0, 1.79f, 0.21f), new Vector3(3.18f, 0.27f, 2.16f), 0);
                var mouth = p + new Vector3(0, 0.79f, -0.72f);
                if (style == "Barricade")
                {
                    var boards = Box("Boarded supply cache", Vector3.zero, new Vector3(2.76f, 1.57f, 0.21f), 2, MovingPart("Cache boards", mouth));
                    Session.AddBreakable(boards, "desert-cache-boards", 3);
                    return;
                }
                var slab = MovingPart("Reliquary seal", mouth);
                Box("Reliquary sandstone slab", Vector3.zero, new Vector3(2.76f, 1.57f, 0.28f), 1, slab);
                var origin = slab.localPosition;
                var mover = Session.AddMover("desert-reliquary", 0, 1.66f, 0.9f, 0, false,
                    lift => slab.localPosition = origin + Vector3.down * lift);
                MotionSound(slab, mover, 1.66f, SoundClips.ActivateGrind, SoundClips.ActivateGrind);
                if (style == "PressureSeal")
                {
                    var plate = Box("Reliquary pressure plate", p + new Vector3(-1.48f, 0.015f, -1.5f), new Vector3(0.95f, 0.06f, 0.75f), 6);
                    var sealPlate = Session.AddTouchplate(plate, "desert-reliquary-plate", true, () =>
                    {
                        Click(plate.transform);
                        mover.OpenPermanently();
                        DaggerfallUI.AddHUDText("The pressure plate sinks. The burial seal opens.");
                    });
                    var plateComponent = sealPlate.GetComponent<DungeonTouchplate>(); if (plateComponent != null) plateComponent.PlayerOnly = true;   // 1.0.5: enemies do not open the seal
                    return;
                }
                var release = Box("Reliquary seal stone", p + new Vector3(1.64f, 0.79f, -0.62f), new Vector3(0.39f, 0.48f, 0.42f), 6);
                Session.AddTrigger(release, "desert-reliquary-stone", true,
                    () => { Click(release.transform); mover.OpenPermanently(); DaggerfallUI.AddHUDText("The sandstone seal sinks."); });
            }
        }

        void BuildDesertPlot(FortYardFeature plot)
        {
            Vector3 p = plot.Position;
            var turn = Quaternion.Euler(0, plot.Yaw, 0);
            Action<string, Vector3, Vector3, int> block = (name, offset, size, surface) =>
                Box(name, p + turn * offset, size, surface, null, turn);
            switch (plot.Style)
            {
                case "Storehouse": case "Study": case "RuinedHouse":
                    bool ruined = plot.Style == "RuinedHouse";
                    string name = plot.Style == "Study" ? "Scribes' study" : ruined ? "Collapsed house" : "Adobe storehouse";
                    block(name + " threshold", new Vector3(0, -0.025f, 0), new Vector3(6.2f, 0.21f, 4.52f), 3);
                    block(name + " rear", new Vector3(0, ruined ? 1.28f : 1.49f, 2.1f), new Vector3(6.2f, ruined ? 2.45f : 2.88f, 0.32f), 0);
                    foreach (float side in new[] { -1f, 1f })
                    {
                        float h = ruined ? (side < 0 ? 1.15f : 1.82f) : 2.88f;
                        block(name + " side", new Vector3(side * 2.94f, 0.05f + h / 2, 0), new Vector3(0.32f, h, 3.88f), 0);
                        block(name + " door pier", new Vector3(side * 2.2f, 0.05f + h / 2, -2.1f), new Vector3(1.8f, h, 0.32f), 0);
                    }
                    if (!ruined)
                    {
                        block(name + " lintel", new Vector3(0, 2.68f, -2.12f), new Vector3(2.58f, 0.5f, 0.34f), 1);
                        block(name + " flat roof", new Vector3(0, 3.03f, 0), new Vector3(6.35f, 0.21f, 4.66f), 0);
                        for (int i = -2; i <= 2; i++)
                            block(name + " exposed joist", new Vector3(i * 0.97f, 2.87f, -2.35f), new Vector3(0.14f, 0.15f, 0.55f), 2);
                        PlaceFlat(plot.Style == "Study" ? "Study lamp" : "Storehouse jars", plot.Style == "Study" ? 210 : 205,
                            plot.Style == "Study" ? 21 : 0, p + turn * new Vector3(-1.55f, 0.08f, 1.2f), transform);
                    }
                    else
                    {
                        block("Fallen adobe", new Vector3(1.8f, 0.26f, 0.68f), new Vector3(1.12f, 0.5f, 0.77f), 1);
                        PlaceFlat("Abandoned bones", 206, 29, p + turn * new Vector3(-1.65f, 0.08f, 0.86f), transform);
                    }
                    break;
                case "Gallery": case "Workshop": case "Camp":
                    bool gallery = plot.Style == "Gallery";
                    string shelter = gallery ? "Sandstone gallery" : plot.Style == "Workshop" ? "Craft shelter" : "Caravan shelter";
                    foreach (float z in new[] { -1.43f, 1.43f })
                        for (int i = -1; i <= 1; i++)
                            block(shelter + " column", new Vector3(i * 2.42f, 1.23f, z),
                                new Vector3(0.36f, 2.46f, 0.36f), gallery ? 1 : 2);
                    block(shelter + " shade", new Vector3(0, 2.55f, 0), new Vector3(5.55f, 0.18f, 3.4f), gallery ? 0 : 2);
                    if (!gallery)
                    {
                        block(shelter + " bench", new Vector3(1.25f, 0.39f, 0.87f), new Vector3(1.8f, 0.78f, 0.67f), 2);
                        PlaceFlat("Storage urn", 205, 0, p + turn * new Vector3(-1.8f, 0, 0.75f), transform);
                    }
                    break;
                case "PalmGarden": case "Court":
                    foreach (float side in new[] { -1f, 1f })
                    {
                        block("Court planter", new Vector3(side * 1.88f, 0.2f, 0), new Vector3(1.65f, 0.42f, 4.3f), 1);
                        PlaceFlat(plot.Style == "PalmGarden" ? "Date palm" : "Desert agave", 503, plot.Style == "PalmGarden" ? 13 : 17,
                            p + turn * new Vector3(side * 1.88f, 0.41f, 0.72f * side), transform);
                        PlaceFlat("Courtyard planting", 503, 23, p + turn * new Vector3(side * 1.88f, 0.41f, -1.15f * side), transform);
                    }
                    break;
                case "Tombs": case "Rubble":
                    for (int i = -1; i <= 1; i++)
                    {
                        float height = plot.Style == "Tombs" ? 0.48f : (2 + i) * 0.48f;
                        block(plot.Style == "Tombs" ? "Burial plinth" : "Spalled masonry", new Vector3(i * 1.8f, height / 2, i * 0.32f),
                            new Vector3(1.35f, height, 2.1f - i * 0.15f), i == 0 ? 1 : 0);
                    }
                    PlaceFlat("Grave bones", 206, 29, p + turn * new Vector3(-2.15f, 0, -1.63f), transform);
                    break;
            }
        }
    }
}
