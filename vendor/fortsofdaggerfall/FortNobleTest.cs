using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.MagicAndEffects;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Utility.AssetInjection;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseKaren(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance;
            var clock = DaggerfallUnity.Instance.WorldTime.Now;
            AdvanceToHour(clock, 12);
            // Older Fort Karen saves already had the generic throne-loot flag set.
            host.Population(62090).ThroneLoot = true;
            yield return Visit(host, "karis");
            var fort = host.GetLevel(62090);
            Check(fort != null && fort.RegionName == "Alcaire", "Fort Karis loads in Alcaire");
            if (fort == null) yield break;
            var noble = fort.GetComponentInChildren<FortNoble>();
            var guards = fort.Soldiers.ToArray();
            Check(noble != null && noble.Soldier.Kind == FortSoldierRegistry.LadyKarenId && !noble.Soldier.Hostile &&
                noble.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.Gender == MobileGender.Female &&
                noble.Npc.Data.gender == Genders.Female &&
                guards.Length == 6 && guards.All(s => !s.Hostile && s.Kind == FortSoldierRegistry.KarenOrcId),
                "Lady Karis and six initially neutral orc guards");
            var npc = fort.OrcWoman == null ? null : fort.OrcWoman.GetComponent<DaggerfallBillboard>();
            Check(npc != null && npc.Summary.Archive == 10018 && npc.Summary.Record == 1, "DET orc attendant in the hall");
            Check(fort.GetComponentsInChildren<DaggerfallBillboard>().Count(b => b.Summary.Archive == 10017) == 2,
                "two DET orc civilians at the market");
            var flags = fort.GetComponentsInChildren<DungeonFlag>();
            Check(fort.ArtHangings.Count == 6 && flags.Length == 2 && fort.ArtHangings.All(pair => pair.Key.sharedMaterial.mainTexture != null),
                "six pink K banners and two flags render");
            bool animated = DungeonArt.AnimateBanners;
            var animate = typeof(DungeonArt).GetProperty("AnimateBanners");
            var flag = flags.FirstOrDefault();
            if (flag != null)
            {
                var mesh = flag.GetComponent<MeshFilter>().sharedMesh;
                animate.SetValue(null, false, null);
                yield return null;
                yield return new WaitForEndOfFrame();
                var still = mesh.vertices;
                yield return new WaitForSecondsRealtime(.2f);
                Check(still.SequenceEqual(mesh.vertices), "Karen flag stays still with Animate Banners off");
                animate.SetValue(null, true, null);
                yield return new WaitForSecondsRealtime(.2f);
                Check(!still.SequenceEqual(mesh.vertices), "Karen flag waves with Animate Banners on");
                animate.SetValue(null, animated, null);
            }
            var keep = fort.Plan.Buildings.Single(b => b.Kind == 38);
            float entranceZ = (keep.Z - fort.Plan.Depth / 2f) * fort.Plan.Cell - 0.14f;
            Check(fort.ArtHangings.Count(pair => pair.Value == "karen_banner" &&
                Mathf.Abs(pair.Key.transform.localPosition.z - entranceZ) < 0.05f &&
                Mathf.Abs(pair.Key.GetComponent<MeshFilter>().sharedMesh.bounds.size.x - 1f) < 0.01f) == 2,
                "two smaller keep entrance banners");
            var dungeonAssets = DaggerfallWorkshop.Game.Utility.ModSupport.ModManager.Instance.GetMod("Dungeon Systems");
            Check(dungeonAssets != null && dungeonAssets.GetAsset<Texture2D>("karen_harling.png") != null &&
                new[] { "karen_banner", "karen_flag", "karen_harling" }.All(name =>
            {
                var classic = dungeonAssets.GetAsset<Texture2D>(name + ".png");
                var hd = dungeonAssets.GetAsset<Texture2D>(name + "_hd.png");
                return classic != null && hd != null && hd.width == classic.width * 4 && hd.height == classic.height * 4;
            }), "Dungeon Systems supplies the plaster and both heraldry resolutions");
            Check(host.Assets.GetAsset<Texture2D>("karen_portrait.png") != null &&
                new[] { 9408, 9410, 9412, 9414, 9416, 9420 }.All(archive =>
                    host.Assets.GetAsset<Texture2D>(archive + "_0-0.png") != null) &&
                !dungeonAssets.AssetNames.Any(asset => asset.EndsWith("karen_portrait.png") || asset.EndsWith("9412_0-0.png")),
                "Forts owns the character sprites and portrait");
            var gilded = fort.GetComponentsInChildren<MeshRenderer>().Where(r =>
                (r.name.StartsWith("Karen gold") || r.name.StartsWith("Dressed portal")) &&
                r.sharedMaterial != null && r.sharedMaterial.mainTexture != null &&
                r.sharedMaterial.mainTexture.name == "ds-gold").ToArray();
            Check(gilded.Count(r => r.name == "Karen gold corner trim") == 4 &&
                gilded.Count(r => r.name == "Karen gold roof trim") == 4 &&
                gilded.Count(r => r.name.StartsWith("Dressed portal")) == 3 &&
                gilded.All(r => r.GetComponent<Collider>() == null || !r.GetComponent<Collider>().enabled),
                "gold trim frames the keep corners, roofline and door without blocking movement");
            Check(new[] { 9408, 9410 }.All(archive => Enumerable.Range(0, 20).All(record =>
            {
                Texture2D[] frames;
                return TextureReplacement.TryImportTexture(archive, record, true, out frames) &&
                    frames.Length == (record < 5 ? 4 : record < 10 ? 6 : 1);
            })), "all edited orc animation frames import in both resolutions");
            if (noble == null || guards.Length == 0) yield break;
            var karenMobile = (DaggerfallMobileUnit)noble.GetComponent<DaggerfallEnemy>().MobileUnit;
            Check(karenMobile.GetSize().y > 1.95f && karenMobile.GetSize().y < 2.15f &&
                host.Assets.GetAsset<Texture2D>("karen_portrait.png") != null &&
                !dungeonAssets.AssetNames.Any(asset => asset.EndsWith("karen-greeting.ogg")) &&
                karenMobile.Enemy.AttackSound == (int)SoundClips.BretonFemalePain1,
                "Lady Karis keeps her portrait and uses a female combat voice without a dialogue greeting");
            Check(new[] { 9416, 9418, 9420, 9422 }.All(a =>
            {
                Texture2D[] frames;
                return TextureReplacement.TryImportTexture(a, 15, true, out frames) && frames.Length == 9 &&
                    TextureReplacement.TryImportTexture(a + 1, 0, true, out frames) && frames.Length == 1;
            }), "both noble variants ship with nine-frame idles and front-facing corpses in both resolutions");
            Check(new[] { 9412, 9414 }.All(archive => Enumerable.Range(0, 25).All(record =>
            {
                Texture2D[] frames;
                return TextureReplacement.TryImportTexture(archive, record, true, out frames) &&
                    frames.Length == (record < 5 ? 8 : record < 10 ? 14 : record < 15 ? 1 : record < 20 ? 9 : 8);
            })), "both Lady Karis sprite sets include every walk, attack, hurt, idle and cast frame");
            var guardMobile = guards[0].GetComponent<DaggerfallEnemy>().MobileUnit;
            Vector2 size = guardMobile.GetSize();
            Vector2 karenSize = karenMobile.GetSize();
            bool wasVanilla = FortSoldierRegistry.Vanilla;
            bool wasHd = DungeonArt.HD;
            var setResolution = typeof(DungeonArt).GetMethod("SetResolution", BindingFlags.Static | BindingFlags.NonPublic);
            foreach (bool vanilla in new[] { !wasVanilla, wasVanilla })
            {
                FortSoldierRegistry.SetSprites(vanilla);
                int archive = vanilla ? 9408 : 9410;
                Check(guards.All(s => s.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.MaleTexture == archive) &&
                    karenMobile.Enemy.FemaleTexture == (vanilla ? 9414 : 9412) &&
                    Vector2.Distance(size, guardMobile.GetSize()) < 0.04f &&
                    Vector2.Distance(karenSize, karenMobile.GetSize()) < 0.04f,
                    "Forts' " + (vanilla ? "Vanilla" : "HD") + " sprite setting changes Karen and all guards at the same scale");
            }
            var plaster = fort.GetComponentsInChildren<MeshRenderer>().First(r => r.sharedMaterial != null &&
                r.sharedMaterial.mainTexture != null && r.sharedMaterial.mainTexture.name.StartsWith("karen_harling")).sharedMaterial;
            setResolution.Invoke(null, new object[] { true });
            Check(plaster.mainTexture.name == "karen_harling_hd" &&
                karenMobile.Enemy.FemaleTexture == (wasVanilla ? 9414 : 9412),
                "Dungeon Systems can switch the plaster independently of actor sprites");
            setResolution.Invoke(null, new object[] { false });
            Check(plaster.mainTexture.name == "karen_harling", "Vanilla plaster is restored on the existing keep");
            setResolution.Invoke(null, new object[] { wasHd });

            var post = fort.NobleRoute.Last();
            var gate = fort.Plan.Buildings.Single(b => b.Step == fort.Plan.MainGateStep);
            float z = (gate.Z + gate.Depth - fort.Plan.Depth / 2f) * fort.Plan.Cell + 5;
            FortMod.Warp(fort.Point(post.x - 8.5f, 0.2f, z + 0.7f), 18);
            Face(18, -15);
            yield return new WaitForSecondsRealtime(1);
            yield return new WaitForEndOfFrame();
            Shot("karen-courtyard");
            setResolution.Invoke(null, new object[] { true });
            yield return new WaitForEndOfFrame();
            Shot("karen-courtyard-hd");
            setResolution.Invoke(null, new object[] { wasHd });
            FortMod.Warp(fort.Point(post.x, 0.18f, post.z - 9f), 0);
            Face(0);
            yield return new WaitForSecondsRealtime(1);
            yield return new WaitForEndOfFrame();
            Shot("karen-audience");
            gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk, false);
            noble.Activate(new RaycastHit());
            yield return new WaitForSecondsRealtime(0.5f);   // 1.0.2: the menu waits for quests to answer the click
            var conversation = DaggerfallUI.UIManager.TopWindow as DaggerfallListPickerWindow;
            if (conversation != null)
            {
                conversation.ListBox.SelectedIndex = 1;
                typeof(DaggerfallListPickerWindow).GetMethod("RaiseOnItemPickedEvent", BindingFlags.Instance | BindingFlags.NonPublic)
                    .Invoke(conversation, null);
                yield return null;   // the talk window opens one frame after the pick (0.18.0)
                yield return new WaitForEndOfFrame();
            }
            Check(DaggerfallUI.UIManager.TopWindow == DaggerfallUI.Instance.TalkWindow &&
                TalkManager.Instance.NameNPC == "Lady Karis" &&
                typeof(DaggerfallTalkWindow).GetField("texturePortrait", BindingFlags.Instance | BindingFlags.NonPublic)
                    .GetValue(DaggerfallUI.Instance.TalkWindow) == host.Assets.GetAsset<Texture2D>("karen_portrait.png"),
                "Lady Karis's conversation uses her name and portrait");
            Run();
            float x = (keep.X + keep.Width / 2f - fort.Plan.Width / 2f) * fort.Plan.Cell;
            float centre = (keep.Z + keep.Depth / 2f - fort.Plan.Depth / 2f) * fort.Plan.Cell;
            float top = FortLevel.KeepLevel(3);
            var attic = fort.Point(x + 1.6f, top + 1.4f, centre - 3);
            RaycastHit roofHit;
            Check(Physics.Raycast(attic, Vector3.up, out roofHit, 14) && roofHit.collider.name == "Main slate roof",
                "treasury looks up to the gable interior");
            var gaps = (from dx in new[] { -7f, -2.8f, -1.5f, 0f, 2.7f, 6.9f }
                        from dz in new[] { -6.2f, -2f, 2f, 6.2f }
                        where !Physics.Raycast(fort.Point(x + dx, top + 1.9f, centre + dz), Vector3.up, 14)
                        select new Vector2(dx, dz)).ToArray();
            var exit = fort.Point(fort.KeepTop.x, FortLevel.KeepLevel(4) - 0.8f, centre - 3f);
            bool openExit = !Physics.Raycast(exit, Vector3.up, out roofHit, 14);
            if (gaps.Length > 0 || !openExit)
                Debug.Log("[Forts] Treasury ceiling gaps: " + string.Join(", ", gaps.Select(g => g.ToString()).ToArray()) +
                    (openExit ? "" : " stair probe hit " + roofHit.collider.name));
            Check(gaps.Length == 0 && openExit,
                "gable and landing cover the ceiling, with the stair exit open");
            FortMod.Warp(fort.Point(x + 0.5f, top + 0.2f, centre - 3.8f), 22);
            Face(22, -22);
            yield return new WaitForEndOfFrame();
            Shot("karen-treasury");
            var heaps = fort.GetComponentsInChildren<DaggerfallLoot>()
                .Where(l => l.TextureArchive == DaggerfallLootDataTables.randomTreasureArchive && l.customDrop &&
                    l.GetComponentInChildren<DungeonArtOwned>() == null).ToArray();
            var stairFoot = new Vector2(x - keep.Width * fort.Plan.Cell / 2 + 3.4f, centre + keep.Depth * fort.Plan.Cell / 2 - 1.6f);
            Check(heaps.Length == 3 && heaps.All(heap =>
            {
                Vector3 local = fort.transform.InverseTransformPoint(heap.transform.position);
                return Vector2.Distance(new Vector2(local.x, local.z), stairFoot) > 3f &&
                    Mathf.Abs(heap.GetComponent<Renderer>().bounds.min.y - fort.Point(x, top, centre).y) < 0.3f;
            }) && heaps.Sum(heap => heap.Items.GetItem(0).stackCount) == 195,
                "three lootable coin heaps sit on the treasury floor clear of the stairs");
            var remainingHeaps = heaps.Skip(1).Select(heap => heap.LoadID).OrderBy(id => id).ToArray();
            if (heaps.Length > 0)
            {
                gm.PlayerEntity.Items.TransferAll(heaps[0].Items);
                GameObjectHelper.RemoveLootContainer(heaps[0]);
            }
            var piles = fort.TreasurePiles.ToArray();
            int activation = ~(1 << LayerMask.NameToLayer("Player"));   // PlayerActivate's mask: loot sits on Ignore Raycast
            var pileLoot = piles.Select(p => p == null ? null : p.transform.parent.GetComponent<DaggerfallLoot>()).ToArray();
            Check(pileLoot.Length == 2 && pileLoot.All(l =>
            {
                if (l == null || l.Items.Count != 4 || l.Items.GetItem(0).stackCount < 300 || l.Items.GetItem(0).stackCount > 500) return false;
                RaycastHit hit;
                Vector3 above = l.transform.TransformPoint(l.GetComponent<BoxCollider>().center) + Vector3.up * 1.2f;
                return !l.GetComponent<Renderer>().enabled && Physics.Raycast(above, Vector3.down, out hit, 2f, activation) && hit.transform == l.transform;
            }), "both 3D treasure piles are hidden-billboard loot containers with gold, two gems and jewellery, reached by activation rays (" +
                string.Join("; ", pileLoot.Select(l => { if (l == null) return "none"; RaycastHit h; var c = l.transform.TransformPoint(l.GetComponent<BoxCollider>().center) + Vector3.up * 1.2f;
                    return l.Items.Count + " items, gold " + l.Items.GetItem(0).stackCount + ", shown " + l.GetComponent<Renderer>().enabled + ", ray " +
                        (Physics.Raycast(c, Vector3.down, out h, 2f, activation) ? h.collider.name + "@" + h.distance.ToString("0.00") : "miss"); }).ToArray()) + ")");
            ulong remainingPile = pileLoot.Length == 2 && pileLoot[1] != null ? pileLoot[1].LoadID : 0;
            if (pileLoot.Length == 2 && pileLoot[0] != null)
            {
                gm.PlayerEntity.Items.TransferAll(pileLoot[0].Items);
                GameObjectHelper.RemoveLootContainer(pileLoot[0]);
            }
            yield return null;
            Check(piles.Length == 2 && piles[0] == null && piles[1] != null && piles[1].activeInHierarchy,
                "an emptied treasure pile disappears with its container; the other stays");
            var vault = fort.KarenVault;
            var button = fort.KarenVaultButton;
            var candelabra = fort.GetComponentsInChildren<Billboard>().SingleOrDefault(b => b.name == "Treasury candelabra");
            var cap = fort.transform.Find("Treasury panelling cap");
            Check(candelabra != null && cap != null && candelabra.Summary.Record == 5 &&
                Mathf.Abs(candelabra.GetComponent<Renderer>().bounds.min.y - cap.GetComponent<Renderer>().bounds.max.y) < .1f,
                "candelabra is seated on top of the hidden compartment");
            Check(vault != null && button != null && button.TryActivate() && !button.TryActivate(),
                "hidden treasury button can be used once");
            var slab = fort.transform.Find("Karen's hidden panel/Treasury sliding panel");
            Check(button != null && slab != null &&
                button.GetComponent<DaggerfallAudioSource>() != null && slab.GetComponent<DaggerfallAudioSource>() != null &&
                DaggerfallUnity.Instance.SoundReader.GetAudioClip(SoundClips.ButtonClick) != null &&
                DaggerfallUnity.Instance.SoundReader.GetAudioClip(SoundClips.DungeonDoorOpen) != null,
                "the treasury switch and sliding panel have separate native sound sources");
            yield return new WaitForSecondsRealtime(2.6f);
            Check(vault != null && vault.Motion.State.Value > 1.85f &&
                fort.GetComponentsInChildren<DaggerfallLoot>().Any(l => l.Items.GetItem(0) != null && l.Items.GetItem(0).stackCount == 750),
                "Dungeon Systems opens the hidden compartment and reveals the 750-gold chest");
            FortMod.Warp(fort.Point(post.x + 3f, 0.18f, post.z - 9f), 0);
            var walker = noble.Soldier;
            var body = walker.GetComponent<CharacterController>();
            foreach (int hour in new[] { 20, 7 })
            {
                AdvanceToHour(clock, hour);
                Vector3 destination = hour == 20 ? fort.NobleRoute[0] : post;
                bool arrived = false;
                bool walked = false;
                float end = Time.realtimeSinceStartup + 36;
                while (!arrived && Time.realtimeSinceStartup < end)
                {
                    Run();
                    yield return null;
                    walked |= walker.Wandering;
                    Vector3 feet = fort.transform.InverseTransformPoint(walker.transform.position - Vector3.up * (body.height / 2 - body.center.y));
                    arrived = walked && !walker.Wandering && Vector3.Distance(feet, destination) < 0.45f;
                }
                Check(arrived, "Fort Karis noble walks to the scheduled post at " + hour + ":00, position " +
                    fort.transform.InverseTransformPoint(walker.transform.position));
            }
            var entity = noble.GetComponent<DaggerfallEntityBehaviour>();
            var spells = entity.Entity.GetSpells();
            Check(spells.Length == 1 && spells[0].Name == "Fireball" && entity.Entity.CurrentMagicka > 0,
                "Lady Karis knows Fireball");
            var effects = noble.GetComponent<EntityEffectManager>();
            int releaseFrame = -1;
            DaggerfallMissile missile = null;
            bool fireMissile = false;
            effects.OnCastReadySpell += spell =>
            {
                releaseFrame = karenMobile.CurrentFrame;
                missile = Object.FindObjectsOfType<DaggerfallMissile>().FirstOrDefault(m => m.Payload == spell);
                fireMissile = missile != null;
            };
            FortMod.Warp(fort.Point(post.x, 0.18f, post.z - 10.2f), 0);
            entity.DamageHealthFromSource(gm.PlayerEntityBehaviour, 1, false, noble.transform.position);
            yield return new WaitForSecondsRealtime(0.25f);
            Check(walker.Hostile && guards.All(s => s.Hostile && s.GetComponent<EnemySenses>().Target == gm.PlayerEntityBehaviour),
                "all Fort Karis orcs defend their noble");
            // Isolate the ranged attack after checking all six guards respond.
            foreach (var guard in guards) guard.gameObject.SetActive(false);
            gm.PlayerEntity.GodMode = true;
            gm.DisableAI = false;
            float deadline = Time.realtimeSinceStartup + 30;
            while (releaseFrame < 0 && Time.realtimeSinceStartup < deadline)
            {
                Run();
                yield return null;
            }
            gm.DisableAI = true;
            gm.PlayerEntity.GodMode = false;
            foreach (var guard in guards) guard.gameObject.SetActive(true);
            Check(releaseFrame >= 3 && releaseFrame < 8 && fireMissile,
                "Lady Karis's combat AI launches a Fireball missile during cast_1 at frame " + releaseFrame);
            if (missile != null)
            {
                yield return new WaitForEndOfFrame();
                Shot("karen-fireball");
            }
            var orc = guards[0].GetComponent<DaggerfallEntityBehaviour>();
            FortSoldierRegistry.SetSprites(false);
            orc.DamageHealthFromSource(gm.PlayerEntityBehaviour, orc.Entity.CurrentHealth, false, orc.transform.position);
            yield return new WaitForSecondsRealtime(0.25f);
            Check(Object.FindObjectsOfType<DaggerfallLoot>().Any(l => l.TextureArchive == FortSoldierRegistry.CorpseOf(FortSoldierRegistry.KarenOrcId)),
                "orc death uses the edited HD corpse archive");
            FortSoldierRegistry.SetSprites(true);
            Check(Object.FindObjectsOfType<DaggerfallLoot>().Any(l => l.TextureArchive == 9409),
                "an existing HD corpse switches to Vanilla");
            entity.DamageHealthFromSource(gm.PlayerEntityBehaviour, entity.Entity.CurrentHealth, false, noble.transform.position);
            yield return new WaitForSecondsRealtime(0.3f);
            Check(Object.FindObjectsOfType<DaggerfallLoot>().Any(l => l.TextureArchive == 9415),
                "Lady Karis leaves her own death_2 corpse");
            FortSoldierRegistry.SetSprites(wasVanilla);
            string checkpoint = unique + "-karen-vault";
            saves.Save(gm.PlayerEntity.Name, checkpoint);
            yield return new WaitForSecondsRealtime(2);
            saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, checkpoint);
            Check(key >= 0, "saved with the treasury open");
            if (key >= 0)
            {
                keys.Add(key);
                saves.Load(key);
                yield return Wait(host);
                var restoredFort = host.GetLevel(62090);
                Check(restoredFort != null && restoredFort.KarenVault.Motion.State.Value > 1.85f &&
                    restoredFort.KarenVaultButton.Used &&
                    restoredFort.GetComponentsInChildren<DaggerfallLoot>().Count(l =>
                        l.Items.GetItem(0) != null && l.Items.GetItem(0).stackCount == 750) == 1,
                    "the open secret panel, used button and single chest survive a save reload");
                Check(restoredFort != null && remainingHeaps.Length == 2 && restoredFort.GetComponentsInChildren<DaggerfallLoot>()
                    .Where(l => l.TextureArchive == DaggerfallLootDataTables.randomTreasureArchive && l.customDrop &&
                        l.GetComponentInChildren<DungeonArtOwned>() == null)
                    .Select(l => l.LoadID).OrderBy(id => id)
                    .SequenceEqual(remainingHeaps),
                    "only the unlooted treasury heaps survive a save reload");
                Check(restoredFort != null && restoredFort.TreasurePiles.Count(p => p != null && p.activeInHierarchy) == 1 &&
                    restoredFort.TreasurePiles.Any(p => p != null && p.activeInHierarchy && p.transform.parent.GetComponent<DaggerfallLoot>() != null &&
                        p.transform.parent.GetComponent<DaggerfallLoot>().LoadID == remainingPile && !p.transform.parent.GetComponent<Renderer>().enabled),
                    "only the unlooted 3D treasure pile and its hidden container survive a save reload");
            }
            foreach (int variant in new[] { FortSoldierRegistry.RedNobleId, FortSoldierRegistry.YellowNobleId, FortSoldierRegistry.BlueNobleId, FortSoldierRegistry.PurpleNobleId }.Concat(FortSoldierRegistry.LadyNobleIds))
            {
                int id = Enumerable.Range(FortMod.LocationId, 62089 - FortMod.LocationId + 1).FirstOrDefault(candidate =>
                {
                    DFLocation location;
                    return FortSoldierRegistry.NobleFor(candidate) == variant &&
                        host.Find(out location, candidate) && !location.HasDungeon;
                });
                Check(id != 0 && host.Travel(id).StartsWith("Travelling to"), "travel to a town with the new noble variant " + variant);
                if (id == 0) continue;
                yield return Wait(host);
                var other = host.GetLevel(id);
                var courtNoble = other == null ? null : other.GetComponentInChildren<FortNoble>();
                // 0.20.0: Hammerfell towns field Hammerfell's own nobles instead.
                int expected = other != null && !string.IsNullOrEmpty(other.Plan.DesertPalette) ? FortSoldierRegistry.NobleFor(id, false, true) : variant;
                Check(courtNoble != null && courtNoble.Soldier.Kind == expected &&
                    courtNoble.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.MaleTexture == FortSoldierRegistry.ArchiveOf(expected),
                    "town spawns the assigned noble variant " + expected);
                if (courtNoble != null)
                    Check(courtNoble.Title == (FortSoldierRegistry.IsFemale(expected) ? "Lady " : "Lord ") + courtNoble.Title.Substring(5).TrimStart() &&
                        courtNoble.Title.StartsWith(FortSoldierRegistry.IsFemale(expected) ? "Lady " : "Lord ") && courtNoble.Title.Length > 6,
                        "noble " + variant + " is titled " + courtNoble.Title);
                if (courtNoble != null && FortSoldierRegistry.IsFemale(expected))
                    Check(courtNoble.Npc.Data.gender == Genders.Female && courtNoble.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.Gender == MobileGender.Female &&
                        new[] { 8, 9, 11 }.Contains(courtNoble.Npc.Data.billboardRecordIndex),
                        "lady noble " + variant + " is female in combat and talk, with a queen's portrait");
                if (courtNoble != null)
                {
                    var mobile = courtNoble.GetComponent<DaggerfallEnemy>().MobileUnit;
                    var reference = GameObjectHelper.CreateEnemy("Original noble height reference",
                        (MobileTypes)FortSoldierRegistry.NobleId, courtNoble.transform.localPosition + Vector3.right * 2,
                        MobileGender.Male, other.transform, MobileReactions.Passive);
                    var original = reference.GetComponent<DaggerfallEnemy>().MobileUnit;
                    foreach (bool vanilla in new[] { !wasVanilla, wasVanilla })
                    {
                        FortSoldierRegistry.SetSprites(vanilla);
                        var definition = FortSoldierRegistry.Register(FortSoldierRegistry.NobleId);
                        definition.Gender = MobileGender.Male;
                        original.SetEnemy(DaggerfallUnity.Instance, definition, MobileReactions.Passive, 0);
                        // The High Elf lady (1244) stands 7.5% taller, plus her bun: anywhere from 0.05 to 0.35 m above the lord.
                        float taller = variant == 1244 ? 0.2f : 0, slack = variant == 1244 ? 0.15f : 0.09f;
                        Check(Mathf.Abs(mobile.GetSize().y - original.GetSize().y - taller) < slack,
                            "variant " + variant + " matches the original noble height" + (taller > 0 ? " (plus the High Elf's 7.5%)" : "") + " in " + (vanilla ? "Vanilla" : "HD") + " (" + mobile.GetSize().y.ToString("0.00") + " vs " + original.GetSize().y.ToString("0.00") + ")");
                    }
                    Object.Destroy(reference);
                }
            }
        }

        static IEnumerator ExerciseNobles(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance;
            foreach (int archive in new[] { 9404, 9406, 9448, 9450, 9452, 9454 })
                Check(Enumerable.Range(15, 5).All(record =>
                {
                    Texture2D[] frames;
                    return TextureReplacement.TryImportTexture(archive, record, out frames) && frames.Length == 9;
                }), "noble archive " + archive + " loads nine idle frames in all five directions");
            foreach (int lady in FortSoldierRegistry.LadyNobleIds)
                foreach (int archive in new[] { FortSoldierRegistry.Register(lady).MaleTexture, 9424 + (lady - 1240) * 4, 9426 + (lady - 1240) * 4 })
                    Check(Enumerable.Range(0, 20).All(record =>
                    {
                        Texture2D[] frames;
                        int expected = record < 5 ? 4 : record < 10 ? 6 : record < 15 ? 1 : 10;
                        return TextureReplacement.TryImportTexture(archive, record, out frames) && frames.Length == expected;
                    }) && ((System.Func<bool>)(() => { Texture2D[] corpse; return TextureReplacement.TryImportTexture(archive + 1, 0, out corpse); }))(),
                        "lady noble archive " + archive + " has 4 walk, 6 attack, 1 hurt and 10 idle frames per direction, and a corpse");
            var clock = DaggerfallUnity.Instance.WorldTime.Now;
            AdvanceToHour(clock, 12);
            int towns = 0;
            for (int id = FortMod.LocationId; id <= 62089; id++)
            {
                DFLocation location;
                if (!host.Find(out location, id) || location.HasDungeon) continue;
                Check(host.Travel(id).StartsWith("Travelling to"), "nobles: travel to " + location.Name);
                yield return Wait(host);
                var fort = host.GetLevel(id);
                if (fort == null || !fort.Plan.Town) continue;
                towns++;
                var nobles = fort.GetComponentsInChildren<FortNoble>();
                var noble = nobles.FirstOrDefault();
                FactionFile.FactionData faction;
                bool vocco = fort.Plan.Special == "Civita";
                float postHeight = vocco ? 0.06f : fort.KeepTop.y;
                Check(nobles.Length == 1 && noble.GetComponent<CharacterController>().enabled &&
                    FortSoldierRegistry.IsNoble(noble.Soldier.Kind) && !noble.Soldier.Hostile &&
                    Mathf.Abs(fort.transform.InverseTransformPoint(noble.Soldier.Home).y - postHeight) < 0.23f &&
                    Mathf.Abs(fort.transform.InverseTransformPoint(noble.GetComponent<CharacterController>().bounds.min).y - postHeight) < 0.3f &&
                    gm.PlayerEntity.FactionData.GetFactionData(noble.Npc.Data.factionID, out faction) &&
                    noble.Npc.Data.mapID == location.MapTableData.MapId,
                    location.Name + " has one talkable court noble " + (vocco ? "in the ground-floor throne room" : "on the top keep deck"));
                if (!vocco && fort.NobleRoute != null)
                {
                    var keep = fort.Plan.Buildings.Single(b => b.Kind == 38);
                    var centre = new Vector2((keep.X + (keep.Width - fort.Plan.Width) / 2f) * fort.Plan.Cell,
                        (keep.Z + (keep.Depth - fort.Plan.Depth) / 2f) * fort.Plan.Cell);
                    var night = fort.NobleRoute[0];
                    float floorHeight = fort.KeepTop.y - 4.4f;
                    Check(Vector2.Distance(centre, new Vector2(night.x, night.z)) <= 1.05f && Mathf.Abs(night.y - floorHeight) < .05f,
                        location.Name + " has a night post near the centre of the floor below the roof (" + night + ")");
                }
            }
            Check(towns == 26, "all 26 town forts visited");

            foreach (string slug in new[] { "azhad", "mageshold", "vocco", "rosencourt", "rochemont", "qorad" })
            {
                AdvanceToHour(clock, 19);
                yield return Visit(host, slug);
                var fort = Nearest();
                var walker = fort.GetComponentInChildren<FortNoble>()?.Soldier;
                if (walker == null) { Check(false, slug + ": noble available for the schedule test"); continue; }
                for (int hour = 20; hour >= 7; hour -= 13)
                {
                    AdvanceToHour(clock, hour);
                    Vector3 post = hour == 20 ? fort.NobleRoute[0] : fort.NobleRoute.Last();
                    var body = walker.GetComponent<CharacterController>();
                    bool walked = false;
                    float until = Time.realtimeSinceStartup + 55;
                    while (Time.realtimeSinceStartup < until)
                    {
                        Run();
                        yield return null;
                        walked |= walker.Wandering;
                        var feet = walker.transform.position - Vector3.up * (body.height / 2 - body.center.y);
                        if (walked && !walker.Wandering && Vector3.Distance(fort.transform.InverseTransformPoint(feet), post) < 0.45f) break;
                    }
                    Check(walked && !walker.Wandering && Time.realtimeSinceStartup < until, slug + ": noble walked to the scheduled floor at " + hour + ":00");
                    if (slug == "vocco")
                    {
                        var throne = fort.transform.Find("Lord's throne");
                        var feet = walker.transform.position - Vector3.up * (body.height / 2 - body.center.y);
                        Check(hour == 20 ? Mathf.Abs(fort.transform.InverseTransformPoint(feet).y - FortLevel.KeepLevel(1)) < 0.4f :
                            Vector3.Distance(feet, throne.position + throne.forward * 1.2f) < 0.45f &&
                            Vector3.Dot(walker.transform.forward, throne.forward) > 0.99f,
                            "Vocco noble is " + (hour == 20 ? "in the banquet hall" : "in front of the throne facing the entrance"));
                    }
                    if (Time.realtimeSinceStartup >= until)
                        Debug.Log("[Forts] Noble route stopped at " + fort.transform.InverseTransformPoint(walker.transform.position) + " going to " + post +
                            " via " + string.Join(", ", fort.NobleRoute.Select(point => point.ToString("F2")).ToArray()));
                }
            }

            AdvanceToHour(clock, 12);
            yield return Visit(host, "azhad");
            var azhad = host.GetLevel(62063);
            var questor = azhad.GetComponentInChildren<FortNoble>();
            if (questor == null) yield break;
            Vector3 floor = questor.Soldier.Home;
            Vector3 position = questor.transform.position;
            FortMod.Warp(new Vector3(position.x, floor.y + 0.15f, position.z - 1.75f), 0);
            Run();
            yield return new WaitForSecondsRealtime(0.8f);
            gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk, false);
            var machine = QuestMachine.Instance;
            var before = machine.GetAllQuests();
            DaggerfallMessageBox offer = null;
            for (int attempt = 0; attempt < 8 && offer == null; attempt++)
            {
                questor.Activate(new RaycastHit());
                yield return new WaitForSecondsRealtime(0.5f);   // 1.0.2: the menu waits for quests to answer the click
                var menu = DaggerfallUI.UIManager.TopWindow as DaggerfallListPickerWindow;
                if (attempt == 0) Check(menu != null, "Azhad noble opens the outdoor conversation menu");
                if (menu == null) yield break;
                menu.ListBox.SelectedIndex = 0;
                typeof(DaggerfallListPickerWindow).GetMethod("RaiseOnItemPickedEvent", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(menu, null);
                yield return null;
                var message = DaggerfallUI.UIManager.TopWindow as DaggerfallMessageBox;
                if (message != null && !message.ClickAnywhereToClose) offer = message;
                else Run(); // A randomly selected native quest can require a building type the fort lacks.
            }
            Check(offer != null, "Azhad noble shows the native quest offer outdoors");
            if (offer == null) yield break;
            typeof(DaggerfallMessageBox).GetMethod("RaiseOnButtonClickEvent", BindingFlags.Instance | BindingFlags.NonPublic)
                .Invoke(offer, new object[] { offer, DaggerfallMessageBox.MessageBoxButtons.Yes });
            Run();
            var uid = machine.GetAllQuests().Except(before).SingleOrDefault();
            var quest = machine.GetQuest(uid);
            Check(quest != null && machine.ActiveQuestor(questor.Npc.Data) != null,
                "accepted Nobility quest tracks the rooftop noble as its quest giver");
            if (quest == null) yield break;
            string name = unique + "-noble";
            saves.Save(gm.PlayerEntity.Name, name);
            yield return new WaitForSecondsRealtime(2);
            saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, name);
            Check(key >= 0, "saved on the roof with the noble's quest active");
            if (key < 0) yield break;
            keys.Add(key);
            saves.Load(key);
            yield return Wait(host);
            Run();
            while (DaggerfallUI.Instance.FadeBehaviour.FadeInProgress)
                yield return null;
            var restored = host.GetLevel(62063).GetComponentInChildren<FortNoble>();
            var person = restored == null ? null : machine.ActiveQuestor(restored.Npc.Data);
            Check(person != null && person.ParentQuest.UID == uid, "the same outdoor quest giver is recognized after loading");
            Check(person != null && restored.Title != null && person.DisplayName == restored.Title &&
                (restored.Title.StartsWith("Lord ") || restored.Title.StartsWith("Lady ")),
                "the quest names its giver by the noble's title (" + (person == null ? "none" : person.DisplayName) + " / " + (restored == null ? "?" : restored.Title) + ")");
            if (person != null)
            {
                gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk, false);
                restored.Activate(new RaycastHit());
                Check(person.HasPlayerClicked, "clicking the restored outdoor noble reaches the active quest");
                yield return new WaitForSecondsRealtime(0.6f);   // 1.0.2: the talk window follows ~0.35 s later; let it open before closing it
            }

            if (restored == null) yield break;
            Run();
            yield return null;
            var garrison = host.GetLevel(62063).Soldiers.Where(s => s != null && s.isActiveAndEnabled).ToArray();
            Check(garrison.Length > 0 && garrison.All(s => !s.Hostile) && !restored.Soldier.Hostile,
                "the noble and garrison start neutral");
            var target = restored.GetComponent<DaggerfallEntityBehaviour>();
            gm.MakeEnemiesHostile();
            yield return new WaitForSecondsRealtime(.25f);
            Check(!restored.Soldier.Hostile && garrison.All(s => !s.Hostile), "unrelated area alert leaves the noble and garrison neutral");
            target.DamageHealthFromSource(gm.PlayerEntityBehaviour, 1, false, restored.transform.position);
            yield return new WaitForSecondsRealtime(.25f);
            Check(restored.Soldier.Hostile && restored.GetComponent<EnemySenses>().Target == gm.PlayerEntityBehaviour &&
                garrison.All(s => s.Hostile && s.GetComponent<EnemySenses>().Target == gm.PlayerEntityBehaviour),
                "attacking the noble alerts every soldier in his fort");

            saves.Load(key);
            yield return Wait(host);
            Run();
            azhad = host.GetLevel(62063);
            restored = azhad.GetComponentInChildren<FortNoble>();
            if (restored == null) { Check(false, "noble is present before the lethal attack"); yield break; }
            target = restored.GetComponent<DaggerfallEntityBehaviour>();
            int region = gm.PlayerGPS.CurrentRegionIndex;
            short legalRep = gm.PlayerEntity.RegionData[region].LegalRep;
            var factions = gm.PlayerEntity.FactionData;
            int magesRep = factions.GetReputation(MagesGuild.FactionId), fightersRep = factions.GetReputation(FightersGuild.FactionId);
            target.DamageHealthFromSource(gm.PlayerEntityBehaviour, target.Entity.CurrentHealth, false, restored.transform.position);
            yield return new WaitForSecondsRealtime(.5f);
            Check(!restored.gameObject.activeSelf && azhad.Soldiers.Where(s => s != null).All(s => s.Hostile) &&
                Object.FindObjectsOfType<DaggerfallLoot>().Any(l => l.TextureArchive == FortSoldierRegistry.CorpseOf(restored.Soldier.Kind)),
                "a killing blow alerts the garrison and leaves the noble's corpse");
            Check(gm.PlayerEntity.RegionData[region].LegalRep == legalRep - 5 &&
                factions.GetReputation(MagesGuild.FactionId) == magesRep && factions.GetReputation(FightersGuild.FactionId) == fightersRep,
                "killing a regional noble costs five local legal reputation");
            saves.Save(gm.PlayerEntity.Name, unique + "-noble-dead");
            yield return new WaitForSecondsRealtime(2);
            saves.EnumerateSaves();
            int deadKey = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, unique + "-noble-dead");
            Check(deadKey >= 0, "saved after the noble's death");
            if (deadKey < 0) yield break;
            keys.Add(deadKey);
            saves.Load(deadKey);
            yield return Wait(host);
            azhad = host.GetLevel(62063);
            Check(azhad.GetComponentInChildren<FortNoble>() == null && azhad.Soldiers.Any(s => s != null && s.Hostile),
                "the noble stays dead and the garrison stays hostile after loading");
            Check(gm.PlayerEntity.RegionData[region].LegalRep == legalRep - 5, "loading the dead noble preserves the penalty without repeating it");

            foreach (var site in new[] { new { Name = "mageshold", Faction = MagesGuild.FactionId }, new { Name = "qorad", Faction = FightersGuild.FactionId } })
            {
                yield return Visit(host, site.Name);
                var guildNoble = Nearest()?.GetComponentInChildren<FortNoble>();
                Check(guildNoble != null, site.Name + " has a noble for the reputation test");
                if (guildNoble == null) continue;
                target = guildNoble.GetComponent<DaggerfallEntityBehaviour>();
                var player = gm.PlayerEntity;
                region = gm.PlayerGPS.CurrentRegionIndex;
                legalRep = player.RegionData[region].LegalRep;
                int otherGuild = site.Faction == MagesGuild.FactionId ? FightersGuild.FactionId : MagesGuild.FactionId;
                int guildRep = player.FactionData.GetReputation(site.Faction), otherRep = player.FactionData.GetReputation(otherGuild);
                target.DamageHealthFromSource(gm.PlayerEntityBehaviour, 1, false, guildNoble.transform.position);
                yield return new WaitForSecondsRealtime(.25f);
                Check(player.FactionData.GetReputation(site.Faction) == guildRep, site.Name + " nonlethal attack costs no reputation");
                target.DamageHealthFromSource(gm.PlayerEntityBehaviour, target.Entity.CurrentHealth, false, guildNoble.transform.position);
                yield return new WaitForSecondsRealtime(.5f);
                Check(player.FactionData.GetReputation(site.Faction) == guildRep - 5 &&
                    player.FactionData.GetReputation(otherGuild) == otherRep && player.RegionData[region].LegalRep == legalRep,
                    site.Name + " kill costs five reputation with its guild");
            }

            yield return Visit(host, "harrowmere");
            var neutral = Nearest()?.GetComponentInChildren<FortNoble>();
            Check(neutral != null && !neutral.Soldier.Hostile, "untouched noble available for testing an unrelated death");
            if (neutral != null)
            {
                var player = gm.PlayerEntity;
                region = gm.PlayerGPS.CurrentRegionIndex;
                legalRep = player.RegionData[region].LegalRep;
                gm.MakeEnemiesHostile();
                neutral.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0);
                yield return new WaitForSecondsRealtime(.5f);
                Check(!neutral.gameObject.activeSelf && player.RegionData[region].LegalRep == legalRep,
                    "death of an untouched noble after an unrelated area alert costs no reputation");
            }
        }

        static void AdvanceToHour(DaggerfallDateTime clock, int hour)
        {
            float seconds = (hour - clock.Hour) * 3600 - clock.Minute * 60 - clock.Second;
            clock.RaiseTime(Mathf.Repeat(seconds, 86400));
        }
    }
}
