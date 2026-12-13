using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortids" mode (1.2.0): the sites once at 62010-62049, 62063-62122 and 62365-62452 answer to DFU at 47000-47187 while Forts
    // keeps their old keys: every site resolves, no old number still names a Forts site, moved forts build under their old key with
    // their cellars' seed (the dungeon header) unchanged, a Forts quest's place carries the new ID, and a quest saved with the old
    // ID is moved to the new one by a real save and load. Dungeon Systems' demo answers at 47188.
    public static partial class FortSelfTest
    {
        static bool idsMode;

        static IEnumerator ExerciseIds(FortMod host)
        {
            var reader = DaggerfallUnity.Instance.ContentReader;
            int resolved = 0, moved = 0, roundTrip = 0, oldStill = 0, seeds = 0;
            foreach (int key in FortMod.SiteIds)
            {
                DFLocation location; int dfu = FortMod.DfuId(key);
                bool found = host.Find(out location, key);
                if (found) resolved++;
                if (dfu == key) continue;
                moved++;
                if (FortMod.FortKey(dfu) == key && FortMod.FortKey(key) == -1) roundTrip++;
                if (reader.LocationIdToMapId(key) == FortMod.SiteMapId(key)) oldStill++;
                if (found && (!location.HasDungeon || location.Dungeon.RecordElement.Header.LocationId == key)) seeds++;
            }
            Check(resolved == 258, "ids: all 258 Forts sites resolve through DFU (" + resolved + ")");
            Check(moved == 188 && roundTrip == moved, "ids: 188 sites moved to 47000-47187 and map back to their keys (" + roundTrip + "/" + moved + ")");
            Check(oldStill == 0, "ids: no old 62000s number still names a Forts site in DFU (" + oldStill + ")");
            Check(seeds == moved, "ids: moved forts' cellars keep their old dungeon seed (" + seeds + "/" + moved + ")");
            Check(reader.LocationIdToMapId(47188) == 155234 && reader.LocationIdToMapId(62003) != 155234, "ids: the Dungeon Systems demo answers at 47188, not 62003");

            // a moved keep and a moved town build under their old keys
            int town = FortMod.SiteIds.First(k => k >= 62063 && k <= 62122 && IsTown(host, k));
            foreach (int key in new[] { 62012, town })
            {
                Debug.Log("[Forts] ids: " + host.Travel(key) + " (DFU " + FortMod.DfuId(key) + ")");
                yield return Wait(host); yield return new WaitForSecondsRealtime(2);
                var level = host.GetLevel(key);
                Check(level != null && level.LocationId == key, "ids: " + FortMod.SiteName(key) + " builds under its old key " + key + " at DFU " + FortMod.DfuId(key));
            }

            // a Forts quest at a moved fort targets the new ID; a save with the old ID is migrated on load
            int fort = 62012; int map = FortMod.SiteMapId(fort);
            var quest = FortQuests.FortQuest("FODMWB01", fort, 0);
            Check(quest != null, "ids: Marshal's warband quest loads for " + FortMod.SiteName(fort));
            if (quest == null) yield break;
            QuestMachine.Instance.StartQuest(quest); yield return new WaitForSecondsRealtime(1.5f);
            Place place = quest.GetAllResources(typeof(Place)).Cast<Place>().FirstOrDefault(p => (p.SiteDetails.mapId & 0xfffff) == map);
            Check(place != null && place.SiteDetails.locationId == FortMod.DfuId(fort), "ids: the quest's fort place carries DFU ID " + FortMod.DfuId(fort) + " (" + (place == null ? "none" : place.SiteDetails.locationId.ToString()) + ")");
            if (place == null) yield break;
            var field = typeof(Place).GetField("siteDetails", BindingFlags.Instance | BindingFlags.NonPublic);
            var old = place.SiteDetails; old.locationId = (uint)fort; field.SetValue(place, old);   // as saved before 1.2.0
            // archers' and Bounty Wardens' sprites live at 42010-42081, their corpses at 9900-9971; nothing of Forts' at 11100-11250
            Texture2D tex;
            int archer = FortSoldierRegistry.FirstRegionalArcherId, warden = FortSoldierRegistry.FirstBountyWardenId;
            bool newArt = DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(FortSoldierRegistry.ArchiveOf(archer), 0, 0, out tex) &&
                DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(FortSoldierRegistry.ArchiveOf(warden), 0, 0, out tex);
            bool oldArt = Enumerable.Range(11100, 151).Any(a => DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(a, 0, 0, out tex));
            newArt &= DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(FortSoldierRegistry.CorpseOf(archer), 0, 0, out tex);
            Check(FortSoldierRegistry.ArchiveOf(archer) >= 42010 && FortSoldierRegistry.ArchiveOf(warden + 3) <= 42081 && FortSoldierRegistry.CorpseOf(archer) >= 9900 && FortSoldierRegistry.CorpseOf(warden + 3) <= 9971 && newArt && !oldArt,
                "ids: archer and warden sprites load from 42010-42081 and corpses from 9900-9971 (archer " + FortSoldierRegistry.ArchiveOf(archer) + ", warden " + FortSoldierRegistry.ArchiveOf(warden) + "), none from 11100-11250");
            // a fallen archer's corpse as an old save holds it (archive 111xx) comes back on its new archive
            var gm = GameManager.Instance; var at = gm.PlayerObject.transform.position + gm.PlayerObject.transform.forward * 4 + Vector3.up;
            var body = GameObjectHelper.CreateEnemy("Forts ids archer", (MobileTypes)archer, at, MobileGender.Male, null, MobileReactions.Passive);
            yield return new WaitForSecondsRealtime(0.5f);
            body.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0);
            yield return new WaitForSecondsRealtime(2);
            int corpseArchive = FortSoldierRegistry.CorpseOf(archer);
            var corpse = FortMod.Loot<DaggerfallLoot>().Select(l => l.GetComponentInChildren<DaggerfallBillboard>()).FirstOrDefault(b => b != null && b.Summary.Archive == corpseArchive);
            Check(corpse != null, "ids: a fallen archer leaves a corpse on archive " + corpseArchive);
            int corpseRecord = corpse != null ? corpse.Summary.Record : 0;
            // a lord's head and a fort map as saved before 1.2.0 (templates 7360 / 7361, icon 9888)
            var itemFlags = BindingFlags.Instance | BindingFlags.NonPublic;
            var head = FortHeads.Make("Cutterface", false, 62012); var fortMap = new FortMapItem(); string headName = head.LongName;
            typeof(DaggerfallUnityItem).GetField("groupIndex", itemFlags).SetValue(head, 7360);
            typeof(DaggerfallUnityItem).GetField("playerTextureArchive", itemFlags).SetValue(head, 9888);
            typeof(DaggerfallUnityItem).GetField("groupIndex", itemFlags).SetValue(fortMap, 7361);
            ulong headUid = head.UID, mapUid = fortMap.UID;
            GameManager.Instance.PlayerEntity.Items.AddItem(head); GameManager.Instance.PlayerEntity.Items.AddItem(fortMap);
            var saves = SaveLoadManager.Instance; var player = GameManager.Instance.PlayerEntity; string name = "FortTest-" + Guid.NewGuid().ToString("N") + "-ids";
            saves.Save(player.Name, name); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int folder = saves.FindSaveFolderByNames(player.Name, name);
            Check(folder >= 0, "ids: game with an old-style quest place saved");
            if (folder < 0) yield break;
            // the corpse as saved before 1.2.0: its archive written back to the 11100 scheme in the save file itself
            string file = System.IO.Path.Combine(saves.GetSaveFolder(folder), "SaveData.txt"); string text = System.IO.File.ReadAllText(file);
            int oldCorpse = FortMod.OldCorpseArchive(corpseArchive);
            var rewritten = System.Text.RegularExpressions.Regex.Replace(text, @"(""textureArchive""\s*:\s*)" + corpseArchive + @"\b", "${1}" + oldCorpse);
            Check(rewritten != text, "ids: the saved corpse rewritten to old archive " + oldCorpse);
            System.IO.File.WriteAllText(file, rewritten);
            saves.Load(folder); yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
            var loaded = QuestMachine.Instance.GetQuest(quest.UID);
            var after = loaded == null ? null : loaded.GetAllResources(typeof(Place)).Cast<Place>().FirstOrDefault(p => (p.SiteDetails.mapId & 0xfffff) == map);
            Check(FortMod.Loot<DaggerfallLoot>().Select(l => l.GetComponentInChildren<DaggerfallBillboard>()).Any(c => c != null && c.Summary.Archive == corpseArchive) &&
                !FortMod.Loot<DaggerfallLoot>().Select(l => l.GetComponentInChildren<DaggerfallBillboard>()).Any(c => c != null && c.Summary.Archive >= 11100 && c.Summary.Archive <= 11250),
                "ids: loading moves the old-archive corpse to archive " + corpseArchive);
            var items = GameManager.Instance.PlayerEntity.Items; var headAfter = items.GetItem(headUid); var mapAfter = items.GetItem(mapUid);
            Check(headAfter != null && headAfter.TemplateIndex == 42000 && headAfter.LongName == headName && headAfter.InventoryTextureArchive == 42000 &&
                mapAfter != null && mapAfter.TemplateIndex == 42001,
                "ids: loading moves the old head sack (" + headName + ") to template 42000 with icon 42000 and the fort map to 42001 (" +
                (headAfter == null ? "no head" : headAfter.TemplateIndex + "/" + headAfter.LongName) + ", " + (mapAfter == null ? "no map" : mapAfter.TemplateIndex.ToString()) + ")");
            Check(after != null && after.SiteDetails.locationId == FortMod.DfuId(fort), "ids: loading moves the saved quest place to DFU ID " + FortMod.DfuId(fort) + " (" + (after == null ? "none" : after.SiteDetails.locationId.ToString()) + ")");
        }
        static bool IsTown(FortMod host, int key)
        {
            DFLocation l; return host.Find(out l, key) && (l.MapTableData.LocationType == DFRegion.LocationTypes.TownVillage || l.MapTableData.LocationType == DFRegion.LocationTypes.TownHamlet);
        }
    }
}
