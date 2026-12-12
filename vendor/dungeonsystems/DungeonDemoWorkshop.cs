using System;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;

namespace DungeonSystemsDemo
{
    // 0.7.0 showcase wing: the Builder's Workshop, reached by the wooden door in the chapel's south wall.
    // A straight hall (local x 34..46, z 0..72) with one station per mechanism. Same demo session; new IDs only.
    public partial class DungeonDemoLevel
    {
        const float WX = 40; // workshop centre line, clear of the chapel and vestry
        public DungeonMover TeethDoor, VaultDoor, NicheSlab;
        public DungeonTrigger TeethLever, UnlockPlate, Tripwire, QuakePlate, WorkshopDoor;
        public DungeonCombination RuneLock, Wardens;
        public DungeonCollapse RottenBridge;
        public DungeonFountain Fountain;
        public DungeonTurret[] Darts;
        public DungeonQuake Quake;
        public DungeonWindow WorkshopWindow;

        void W(string name, float x, float y, float z, float w, float h, float d, string texture = "Med_C1_Main") { Block(name, WX + x, y, z, w, h, d, texture); }
        public Vector3 WorkshopPoint(float x, float y, float z) { return Point(WX + x, y, z); }
        // Side wall from z -0.25 to 72.25 with doorway gaps (z0..z1, 2.8 m high).
        void SideWall(float x, params Vector2[] gaps)
        {
            float from = -0.25f;
            foreach (var gap in gaps)
            {
                W("Workshop side wall", x, 0.25f, (from + gap.x) / 2, 0.5f, 9.5f, gap.x - from);
                W("Workshop side lintel", x, 3.9f, (gap.x + gap.y) / 2, 0.5f, 2.2f, gap.y - gap.x);
                W("Workshop side footing", x, -2.25f, (gap.x + gap.y) / 2, 0.5f, 4.5f, gap.y - gap.x);
                from = gap.y;
            }
            W("Workshop side wall", x, 0.25f, (from + 72.25f) / 2, 0.5f, 9.5f, 72.25f - from);
        }

        void BuildWorkshop()
        {
            // Entry from the chapel, beside the blue exit.
            var door = Box("Builder's Workshop door", new Vector3(-3.8f, 1.3f, 0.3f), new Vector3(1.6f, 2.6f, 0.2f), "Med_Wood1");
            WorkshopDoor = Session.AddTrigger(door, "workshop-door", false, () => DungeonDemoMod.Warp(WorkshopPoint(0, 0, 3), 0));
            Plaque("THE BUILDER'S WORKSHOP", "The wooden door leads to the Builder's Workshop, where the newer machines are kept: glass, teeth doors, rune locks, wardens, darts, a rotten bridge, a trembling hall and a fountain.", new Vector3(-3.8f, 3.3f, 0.25f), 180);

            // Shell. The floor has a pit at z 44..54; side walls reach down into it.
            SideWall(-6.25f, new Vector2(23, 25)); SideWall(6.25f, new Vector2(25.5f, 28.5f));
            W("Workshop south wall", 0, 2.5f, -0.25f, 12.5f, 5, 0.5f); W("Workshop north wall", 0, 2.5f, 72.25f, 12.5f, 5, 0.5f);
            W("Workshop floor south", 0, -0.25f, 22, 12, 0.5f, 44, "stone_floor_1"); W("Workshop floor north", 0, -0.25f, 63, 12, 0.5f, 18, "stone_floor_1");
            W("Workshop pit floor", 0, -4.25f, 49, 12, 0.5f, 10, "stone_floor_1");
            foreach (float z in new[] { 43.75f, 54.25f }) W("Workshop pit end wall", 0, -2.5f, z, 12, 4, 0.5f);
            W("Workshop ceiling", 0, 5.2f, 36, 12.5f, 0.4f, 72.5f, "Med_Wood1");
            for (float z = 4; z < 72; z += 8) LightAt(WX, 3.8f, z, new Color(1, 0.8f, 0.55f), 11);
            var back = Box("Back to the chapel", new Vector3(WX, 1.4f, 0.3f), new Vector3(2.4f, 2.8f, 0.2f), "Med_Wood1");
            Session.AddTrigger(back, "workshop-back", false, () => DungeonDemoMod.Warp(Point(-3.8f, 0, 2), 0));
            Plaque("BACK TO THE CHAPEL", "Use the door behind you to return to the chapel. Every machine here remembers its state when you save.", new Vector3(WX - 5.85f, 1.6f, 3), 270);

            // 1. Breakable glass blocks the way: strike it to hear and see it shatter.
            W("Glass wall west", -3.6f, 2.5f, 8, 4.8f, 5, 0.5f); W("Glass wall east", 3.6f, 2.5f, 8, 4.8f, 5, 0.5f); W("Glass lintel", 0, 3.9f, 8, 2.4f, 2.2f, 0.5f);
            WorkshopWindow = DungeonWindow.Create(Session, "workshop-window", transform, 1); WorkshopWindow.transform.localPosition = new Vector3(WX, 0, 8);
            Plaque("STRIKE THE GLASS", "A pane of glass seals the workshop. Strike it with a weapon, an arrow or a spell to shatter it, then step through the frame.", new Vector3(WX - 3.6f, 2.2f, 7.65f));

            // 2. A pressure plate unlocks a locked lever; the lever opens a teeth door.
            W("Teeth wall west", -3.875f, 2.5f, 18, 4.25f, 5, 0.5f); W("Teeth wall east", 3.875f, 2.5f, 18, 4.25f, 5, 0.5f); W("Teeth lintel", 0, 4.5f, 18, 3.5f, 1, 0.5f);
            var jaw = new GameObject("Teeth door"); jaw.transform.SetParent(transform, false);
            var upper = new GameObject("upper jaw"); upper.transform.SetParent(jaw.transform, false); upper.transform.localPosition = new Vector3(WX, 3, 18);
            var lower = new GameObject("lower jaw"); lower.transform.SetParent(jaw.transform, false); lower.transform.localPosition = new Vector3(WX, 1, 18);
            Box("upper jaw plate", new Vector3(0, 0.2f, 0), new Vector3(3.5f, 1.6f, 0.3f), "Metal1", upper.transform);
            Box("lower jaw plate", new Vector3(0, -0.2f, 0), new Vector3(3.5f, 1.6f, 0.3f), "Metal1", lower.transform);
            for (int i = 0; i < 4; i++)
            {
                Box("upper tooth", new Vector3(-1.3f + 0.86f * i, -0.85f, 0), new Vector3(0.4f, 0.5f, 0.3f), "Rust1", upper.transform);
                Box("lower tooth", new Vector3(-0.87f + 0.86f * i, 0.85f, 0), new Vector3(0.4f, 0.5f, 0.3f), "Rust1", lower.transform);
            }
            TeethDoor = Session.AddSplitDoor("workshop-teeth", new[] { upper.transform, lower.transform }, new[] { Vector3.up * 2.2f, Vector3.down * 2.2f }, 1.5f, 5);
            TeethLever = Session.AddLockedTrigger(Handle("Teeth door lever", new Vector3(WX - 3, 1.5f, 17.7f)), "workshop-teeth-lever", false,
                () => { TeethDoor.Open(); DaggerfallUI.Instance.PlayOneShot(SoundClips.ActivateGears); }, "The lever will not move. Something in this room must free it.");
            var plate = Box("Pressure plate", new Vector3(WX, 0.05f, 13), new Vector3(2, 0.1f, 2), "Metal1");
            UnlockPlate = Session.AddTouchplate(plate, "workshop-unlock-plate", true, () => { TeethLever.Unlock(); DaggerfallUI.AddHUDText("Something clicks inside the wall. The lever is free.", 4); });
            Plaque("THE TEETH DOOR", "A locked lever opens these jaws. Step onto the iron pressure plate to free it, then use or strike the lever. The jaws stay open five seconds and will not close on anyone standing in them.", new Vector3(WX - 3.6f, 3.2f, 17.7f));

            // 3. Rune lock (east wall) and the three wardens (west).
            var dials = new GameObject[3]; var colours = new[] { new Color(0.9f, 0.15f, 0.1f), new Color(0.2f, 0.85f, 0.25f), new Color(0.2f, 0.4f, 1), new Color(1, 0.8f, 0.2f) };
            for (int i = 0; i < 3; i++)
            {
                dials[i] = Box("Rune dial " + (i + 1), new Vector3(WX + 5.8f, 1.5f, 20.5f + 1.2f * i), new Vector3(0.25f, 0.6f, 0.6f), "Metal1");
                var material = new Material(dials[i].GetComponent<Renderer>().sharedMaterial); owned.Add(material); dials[i].GetComponent<Renderer>().sharedMaterial = material;
            }
            var vaultLeaves = new GameObject("Vault doors"); vaultLeaves.transform.SetParent(transform, false);
            var north = Box("Vault door north", new Vector3(WX + 6.25f, 1.4f, 27.75f), new Vector3(0.3f, 2.8f, 1.5f), "Med_Wood1", vaultLeaves.transform);
            var south = Box("Vault door south", new Vector3(WX + 6.25f, 1.4f, 26.25f), new Vector3(0.3f, 2.8f, 1.5f), "Med_Wood1", vaultLeaves.transform);
            VaultDoor = Session.AddSplitDoor("workshop-vault", new[] { north.transform, south.transform }, new[] { Vector3.forward * 1.45f, Vector3.back * 1.45f }, 1, 0, false);
            W("Vault floor", 7.75f, -0.25f, 27, 3, 0.5f, 3, "stone_floor_1"); W("Vault back", 9.5f, 2.5f, 27, 0.5f, 5, 4);
            foreach (float z in new[] { 25.25f, 28.75f }) W("Vault side", 7.75f, 2.5f, z, 3, 5, 0.5f);
            W("Vault cap", 7.75f, 5.2f, 27, 3.5f, 0.4f, 4); LightAt(WX + 8, 2.5f, 27, new Color(1, 0.8f, 0.3f), 4);
            Session.AddSecret(Box("Vault mosaic", new Vector3(WX + 8, 0.03f, 27), new Vector3(2, 0.06f, 2), "Mosaic1"), "workshop-secret-vault");
            var purse = Box("Vault purse", new Vector3(WX + 8.6f, 0.3f, 27), new Vector3(0.5f, 0.5f, 0.5f), "Med_Wood1");
            Session.AddTrigger(purse, "workshop-vault-gold", true, () => Reward(30, "Thirty gold pieces lie in the rune vault."));
            RuneLock = Session.AddCombination("workshop-rune-lock", dials, 4, new[] { 3, 0, 2 },
                () => { VaultDoor.OpenPermanently(); DaggerfallUI.Instance.PlayOneShot(SoundClips.ActivateGears); DaggerfallUI.AddHUDText("The rune lock turns. The vault doors slide apart.", 4); },
                (dial, position) => dials[dial].GetComponent<Renderer>().sharedMaterial.color = colours[position]);
            Plaque("THE RUNE LOCK", "Use each dial to change its colour: red, green, blue, gold. The builder scratched the order beside it: GOLD - RED - BLUE, from the near dial to the far one.", new Vector3(WX + 5.85f, 3.2f, 21.7f), 90);

            var wardens = new Transform[3];
            for (int i = 0; i < 3; i++)
            {
                W("Warden plinth", -3.5f, 0.15f, 21 + 3 * i, 1.2f, 0.3f, 1.2f, "Med_C1_Alt");
                wardens[i] = Box("Warden " + (i + 1), new Vector3(WX - 3.5f, 1.3f, 21 + 3 * i), new Vector3(0.7f, 2, 0.7f), "Med_C1_Alt").transform;
                var face = Box("Warden face", new Vector3(0, 0.3f, 0.6f), new Vector3(0.85f, 0.08f, 0.7f), "Metal1", wardens[i]);
                face.GetComponent<Collider>().enabled = false; // the body is the Activate target
            }
            var slab = Box("Niche slab", new Vector3(WX - 6.25f, 1.4f, 24), new Vector3(0.6f, 2.8f, 2), "Med_C1_Main");
            NicheSlab = Session.AddMover("workshop-niche", 0, 3, 1, 0, false, v => slab.transform.localPosition = new Vector3(WX - 6.25f, 1.4f - v, 24));
            W("Niche floor", -7.5f, -0.25f, 24, 2.5f, 0.5f, 2, "stone_floor_1"); W("Niche back", -8.75f, 2, 24, 0.5f, 4, 2.5f);
            foreach (float z in new[] { 22.75f, 25.25f }) W("Niche side", -7.5f, 2, z, 2.5f, 4, 0.5f);
            W("Niche cap", -7.5f, 4.2f, 24, 2.5f, 0.4f, 3); LightAt(WX - 7.6f, 2.5f, 24, new Color(0.45f, 0.65f, 1), 4);
            Session.AddSecret(Box("Niche mosaic", new Vector3(WX - 7.6f, 0.03f, 24), new Vector3(1.6f, 0.06f, 1.6f), "Mosaic1"), "workshop-secret-niche");
            Wardens = Session.AddStatuePuzzle("workshop-wardens", wardens, 4, new[] { 3, 3, 3 },
                () => { NicheSlab.OpenPermanently(); DaggerfallUI.AddHUDText("All three wardens face the wall. A stone slab sinks away.", 4); }, new[] { 0, 1, 2 });
            Plaque("THE THREE WARDENS", "Use a warden to turn it a quarter. When all three wardens look at the west wall, the wall opens.", new Vector3(WX - 5.85f, 3.2f, 20), 270);

            // 4. Dart gallery: a rusty tripwire fires two wall turrets at the player.
            W("Gallery wall west", -3.75f, 2.5f, 30, 4.5f, 5, 0.5f); W("Gallery wall east", 3.75f, 2.5f, 30, 4.5f, 5, 0.5f);
            Darts = new DungeonTurret[2];
            for (int i = 0; i < 2; i++)
            {
                float z = 34 + 4 * i;
                W("Dart nozzle", 5.85f, 1.4f, z, 0.3f, 0.3f, 0.3f, "Rust1");
                var mount = new GameObject("Dart turret"); mount.transform.SetParent(transform, false);
                mount.transform.localPosition = new Vector3(WX + 5.5f, 1.4f, z); mount.transform.localRotation = Quaternion.Euler(0, 270, 0);
                Darts[i] = mount.AddComponent<DungeonTurret>(); Darts[i].Configure(4, 18, 20);
            }
            var wire = Box("Tripwire strip", new Vector3(WX, 0.03f, 36), new Vector3(12, 0.06f, 1.2f), "Rust1");
            Tripwire = Session.AddTouchplate(wire, "workshop-tripwire", false, () => { foreach (var dart in Darts) dart.FireAtPlayer(); DaggerfallUI.Instance.PlayOneShot(SoundClips.ArrowShoot); });
            Plaque("DART GALLERY", "The rusty strip across the floor beyond is a tripwire. Each time you step on it, darts fly from the east wall. Jump over it, or take the hits and heal at the fountain at the far end.", new Vector3(WX - 3.75f, 2.4f, 29.7f));

            // 5. The rotten bridge collapses; a stair on the east side climbs out of the pit.
            var bridge = new GameObject("Rotten bridge"); bridge.transform.SetParent(transform, false); bridge.transform.localPosition = new Vector3(WX, 0, 49);
            for (int i = 0; i < 4; i++) Box("Rotten plank", new Vector3(0, -0.15f, -3.75f + 2.5f * i), new Vector3(2.5f, 0.3f, 2.4f), "Med_Wood1", bridge.transform);
            RottenBridge = Session.AddCollapsingFloor("workshop-bridge", bridge, 1.2f);
            RottenBridge.Collapsing += () => { DaggerfallUI.Instance.PlayOneShot(SoundClips.StormThunderRoll); DaggerfallUI.AddHUDText("The bridge gives way!", 3); };
            for (int i = 0; i < 10; i++)
            {
                float start = 45 + 0.85f * i, top = -4 + 0.4f * (i + 1);
                W("Pit stair " + i, 4.75f, (top - 4) / 2, (start + 54) / 2, 2.5f, top + 4, 54 - start, "stone_floor_1");
            }
            Session.AddSecret(Box("Pit mosaic", new Vector3(WX - 3.5f, -3.97f, 46), new Vector3(2, 0.06f, 2), "Mosaic1"), "workshop-secret-pit");
            LightAt(WX - 2, -2, 49, new Color(0.45f, 0.65f, 1), 8);
            Plaque("THE ROTTEN BRIDGE", "The planks hold for a moment only once you stand on them. Cross quickly. If you fall, the stair on the east side climbs out, and the bottom of the pit hides something.", new Vector3(WX - 5.85f, 2, 42.5f), 270);

            // 6. Trembling hall and the fountain.
            var quakeStrip = Box("Cracked threshold", new Vector3(WX, 0.03f, 57), new Vector3(12, 0.06f, 1.5f), "Med_C1_Alt");
            var quakeRoot = new GameObject("Workshop quake"); quakeRoot.transform.SetParent(transform, false); quakeRoot.transform.localPosition = new Vector3(WX, 4.4f, 64);
            Quake = quakeRoot.AddComponent<DungeonQuake>(); Quake.Configure(new Vector3(10, 0.6f, 12), 2, 5, Surface("Med_C1_Alt"));
            QuakePlate = Session.AddTouchplate(quakeStrip, "workshop-quake-plate", false, () =>
            {
                if (Quake.Active) return;
                Quake.Begin(5, 2.5f); DaggerfallUI.Instance.PlayOneShot(SoundClips.StormThunderRoll); DaggerfallUI.AddHUDText("The hall shakes! Stones fall from the ceiling.", 4);
            });
            var basin = Box("Fountain basin", new Vector3(WX - 4, 0.5f, 68), new Vector3(1.6f, 1, 1.6f), "Med_C1_Alt");
            var water = Box("Fountain water", new Vector3(WX - 4, 1.02f, 68), new Vector3(1.3f, 0.04f, 1.3f), "Mosaic1"); water.GetComponent<Collider>().enabled = false;
            var waterMaterial = new Material(water.GetComponent<Renderer>().sharedMaterial); waterMaterial.color = new Color(0.3f, 0.55f, 1); owned.Add(waterMaterial);
            water.GetComponent<Renderer>().sharedMaterial = waterMaterial; LightAt(WX - 4, 2, 68, new Color(0.4f, 0.6f, 1), 5);
            Fountain = Session.AddFountain(basin, "workshop-fountain", 5, 15);
            Fountain.Dried += () => water.SetActive(false);
            water.SetActive(Fountain.Remaining > 0);
            Plaque("TREMBLING HALL", "Step over the cracked threshold and the hall shakes, dropping stones that hurt. The fountain in the corner heals fifteen health per drink, five drinks in all.", new Vector3(WX - 5.85f, 2.4f, 60), 270);
            var end = Box("Workshop return", new Vector3(WX + 2, 1.4f, 71.9f), new Vector3(2.4f, 2.8f, 0.2f), "Metal1");
            var blue = new Material(end.GetComponent<Renderer>().sharedMaterial); blue.color = new Color(0.15f, 0.65f, 1); owned.Add(blue); end.GetComponent<Renderer>().sharedMaterial = blue;
            Session.AddTrigger(end, "workshop-return", false, () => DungeonDemoMod.Warp(Point(-3.8f, 0, 2), 0));
            Plaque("END OF THE WORKSHOP", "The blue door returns you to the chapel. The workshop hides three secrets.", new Vector3(WX + 2, 3.4f, 71.85f));
        }
    }
}
