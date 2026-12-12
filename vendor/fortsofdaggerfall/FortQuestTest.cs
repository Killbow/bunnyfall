using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallConnect.Utility;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;

namespace FortsOfDaggerfall
{
    // "fortquests" mode (0.21.1): the Marshal's "Break the warband", start to finish. The forts with a lord; the Marshal's pick
    // (own region, else the nearest); the offer through MarshalQuestWindow and acceptance; the quest's fort, map reveal and
    // journal; reporting too early; a save and reload; the lord's death at the fort (the FoD condition fires); the report to
    // the Marshal (reward and reputation) and the quest's end.
    public static partial class FortSelfTest
    {
        static bool questMode;
        static readonly FieldInfo staticNpcData = typeof(StaticNPC).GetField("npcData", BindingFlags.Instance | BindingFlags.NonPublic);

        // A stand-in for a palace Marshal: the same talk record and court faction (TownSoldiers.ManMarshal).
        static StaticNPC MarshalStandIn(int regionIndex)
        {
            var factions = GameManager.Instance.PlayerEntity.FactionData;
            var court = factions.FindFactions((int)FactionFile.FactionTypes.Courts, (int)FactionFile.SocialGroups.Nobility,
                (int)FactionFile.GuildGroups.Region, regionIndex).FirstOrDefault();
            if (court.id == 0) factions.GetRegionFaction(regionIndex, out court);
            var npc = new GameObject("Fort test Marshal").AddComponent<StaticNPC>();
            npc.SetLayoutData(new DFBlock.RmbBlockFlatObjectRecord
            {
                XPos = 970000 + 4242, YPos = 77, ZPos = 999001, TextureArchive = 183, TextureRecord = 4, FactionID = (short)court.id, Flags = 0,
                Position = 9000000000L + 999001 * 100000L + 4242
            }, 999001, 0);
            return npc;
        }

        static IEnumerator ExerciseQuests(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; var ui = DaggerfallUI.UIManager;

            // The forts a Marshal can send the player to.
            var lords = FortQuests.LordForts;
            Check(lords.Count >= 20 && !lords.Contains(62044) && !lords.Contains(62047) && !lords.Contains(62090) && !lords.Contains(62046) && !lords.Contains(62079),
                "quests: " + lords.Count + " forts have a lord to kill (not Bodius, Vocco, Karis or the guild forts)");
            int local = FortQuests.PickWarbandFort("Daggerfall", new DFPosition(200, 160), new System.Random(1));
            Check(local != 0 && FortMod.SiteRegion(local) == "Daggerfall", "quests: a Daggerfall Marshal picks a Daggerfall fort (" + FortMod.SiteName(local) + ")");
            var kambria = new DFPosition(614, 87);
            int near = FortQuests.PickWarbandFort("Orsinium", kambria, new System.Random(1));
            System.Func<int, int> dist = id => { int m = FortMod.SiteMapId(id); int dx = m % 1000 - kambria.X, dy = m / 1000 - kambria.Y; return dx * dx + dy * dy; };
            Check(near != 0 && lords.Where(id => !FortQuests.LordSlain(id)).All(id => dist(id) >= dist(near)),
                "quests: with no fort of his own the Marshal picks the nearest (" + FortMod.SiteName(near) + ", " + FortMod.SiteRegion(near) + ")");

            // The offer: Get Quest from the Marshal, then Yes.
            var gps = gm.PlayerGPS;
            var marshal = MarshalStandIn(gps.CurrentRegionIndex);
            qm.LastNPCClicked = marshal;
            int court = marshal.Data.factionID, repBefore = gm.PlayerEntity.FactionData.GetReputation(court);
            FortQuests.OnlyKind = FortQuests.Warband;   // the Marshal offers one kind at random; this part plays the warband
            var window = new MarshalQuestWindow(ui, marshal.Data, TownSoldiers.MarshalNoWork);
            ui.PushWindow(window);
            yield return new WaitForSecondsRealtime(0.5f);
            var offer = ui.TopWindow as DaggerfallMessageBox;
            var offered = typeof(DaggerfallQuestPopupWindow).GetField("offeredQuest", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(window) as Quest;
            Check(offer != null && offered != null && offered.QuestName == FortQuests.Warband, "quests: Get Quest from the Marshal offers Break the Warband");
            FortQuests.OnlyKind = null;
            if (offer == null || offered == null) yield break;
            typeof(DaggerfallQuestPopupWindow).GetMethod("OfferQuest_OnButtonClick", BindingFlags.Instance | BindingFlags.NonPublic)
                .Invoke(window, new object[] { offer, DaggerfallMessageBox.MessageBoxButtons.Yes });
            yield return new WaitForSecondsRealtime(1f);
            // DFU pauses quests while a message box is open: close the acceptance text, then let the start-up task run.
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            yield return new WaitForSecondsRealtime(1.5f);
            System.Func<Quest> running = () => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == FortQuests.Warband);
            var quest = running();
            var place = quest == null ? null : quest.GetPlace(new Symbol("_fort_"));
            int fort = place == null ? 0 : FortMod.SiteAtMap(place.SiteDetails.mapId);
            Check(quest != null && fort != 0 && lords.Contains(fort) && !FortQuests.LordSlain(fort),
                "quests: accepted; the quest names " + (fort == 0 ? "no fort" : FortMod.SiteName(fort)) + ", whose lord lives");
            if (fort == 0) yield break;
            var questor = quest.GetAllResources(typeof(Person)).Cast<Person>().FirstOrDefault(p => p.IsQuestor);
            Check(questor != null && qm.IsNPCDataEqual(questor.QuestorData, marshal.Data), "quests: the Marshal is the questor");
            if (questor == null) yield break;
            var record = questor.QuestorData;
            Check(gps.HasDiscoveredLocation(FortMod.SiteMapId(fort)), "quests: the fort is revealed on the travel map");
            Check(quest.GetLogMessages() != null && quest.GetLogMessages().Length >= 1, "quests: the journal has the commission");
            string fortRegion = FortMod.SiteRegion(fort);
            Check(Enumerable.Range(0, 20).All(i => FortQuests.PickWarbandFort(fortRegion, new DFPosition(0, 0), new System.Random(i)) != fort),
                "quests: no second Marshal sends the player to the same fort while the quest runs");

            // Reporting too early.
            qm.LastNPCClicked = marshal;
            yield return new WaitForSecondsRealtime(1f);
            Check(ui.TopWindow is DaggerfallMessageBox && running() != null, "quests: reporting without the head: \"come back when you can show it to me\"");
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            // 1.0.9: an older lord's head of this fort (kept until the fort was regarrisoned) is no proof; the lord still lives.
            var oldHead = FortHeads.Make("Old Lord", false, fort); gm.PlayerEntity.Items.AddItem(oldHead);
            qm.LastNPCClicked = marshal;
            yield return new WaitForSecondsRealtime(1f);
            Check(running() != null && gm.PlayerEntity.Items.Contains(oldHead), "quests: an older lord's head of the fort does not end the quest");
            gm.PlayerEntity.Items.RemoveItem(oldHead);
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);

            // Save and reload: the quest and its Forts condition come back.
            string name = unique + "-quest";
            saves.Save(gm.PlayerEntity.Name, name); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(gm.PlayerEntity.Name, name);
            Check(key >= 0, "quests: checkpoint written"); if (key < 0) yield break; keys.Add(key);
            saves.Load(key); yield return Wait(host);
            quest = running();
            Check(quest != null && quest.GetTask(new Symbol("_slain_")) != null && !quest.GetTask(new Symbol("_slain_")).IsTriggered,
                "quests: the quest survives a save and reload, its lord not yet slain");
            if (quest == null) yield break;

            // At the fort: the lord falls, the Forts condition fires (popup, journal, legal reputation in the fort's region).
            Check(host.Travel(fort).StartsWith("Travelling to"), "quests: travel to " + FortMod.SiteName(fort)); yield return Wait(host);
            var level = host.GetLevel(fort);
            var leader = level == null ? null : level.Leader;
            Check(leader != null, "quests: " + FortMod.SiteName(fort) + "'s lord is there");
            if (leader == null) yield break;
            int region = DaggerfallUnity.Instance.ContentReader.MapFileReader.GetRegionIndex(fortRegion);
            int legal = gm.PlayerEntity.RegionData[region].LegalRep;
            string lordName = leader.name; Vector3 lordAt = leader.transform.position;
            ((EnemyEntity)leader.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
            yield return new WaitForSecondsRealtime(2f);
            // His head lies in his corpse's loot: named after him, a slim or bulky sack by his kind, with an icon from Dungeon Systems.
            var corpse = Object.FindObjectsOfType<DaggerfallLoot>().Where(l => (l.transform.position - lordAt).sqrMagnitude < 16)
                .OrderBy(l => (l.transform.position - lordAt).sqrMagnitude).FirstOrDefault();
            FortHeadItem head = null;
            if (corpse != null) for (int i = 0; i < corpse.Items.Count; i++) if (corpse.Items.GetItem(i) is FortHeadItem) head = (FortHeadItem)corpse.Items.GetItem(i);
            bool orcLord = level.LeaderLook != null && level.LeaderLook.Style == LeaderStyle.Warchief;
            Check(head != null && head.ItemName == lordName + "'s Head" && head.Fort == fort && head.Orc == orcLord,
                "quests: the lord's corpse holds \"" + (head == null ? "no head" : head.ItemName) + "\" (" + (orcLord ? "orc" : "bandit") + " sack)");
            if (head == null) yield break;
            var icon = DaggerfallUnity.Instance.ItemHelper.GetInventoryImage(head);
            Check(icon.texture != null && icon.width == (orcLord ? 38 : 30) && icon.texture.width >= icon.width,
                "quests: the head sack has its Dungeon Systems icon (" + icon.width + "x" + icon.height + ", texture " + (icon.texture == null ? "none" : icon.texture.width + "px") + ")");
            corpse.Items.RemoveItem(head); gm.PlayerEntity.Items.AddItem(head);
            Check(FortQuests.LordSlain(fort) && quest.GetTask(new Symbol("_slain_")).IsTriggered && running() != null,
                "quests: killing the lord completes the fort's part of the quest");
            // The task's popup holds the quest until it is closed; then the rest of the task (legal reputation, journal) runs.
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            yield return new WaitForSecondsRealtime(1.5f);
            Check(gm.PlayerEntity.RegionData[region].LegalRep == legal + 2,
                "quests: legal reputation in " + fortRegion + " rises (" + legal + " to " + gm.PlayerEntity.RegionData[region].LegalRep + ")");
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);

            // The report: the real Marshal is placed again with the same record on each visit, so a stand-in carrying the
            // questor's own data is him. Reward, reputation with his court, quest over.
            // 1.0.7: the Bounty Warden will not buy a head this quest is waiting for; a lord's head no quest wants she pays for.
            var promisedHead = FortHeads.Carried(fort); var freeHead = FortHeads.Make("Test Brigand", false, fort == 62010 ? 62011 : 62010);
            Check(promisedHead != null && FortBountyWarden.QuestHead(promisedHead) && !FortBountyWarden.QuestHead(freeHead),
                "quests: the Bounty Warden leaves the Marshal's head to his quest and pays for a lord no quest wants");
            marshal = MarshalStandIn(gps.CurrentRegionIndex);
            staticNpcData.SetValue(marshal, record);
            qm.LastNPCClicked = marshal;
            yield return new WaitForSecondsRealtime(2f);
            bool reward = ui.TopWindow is DaggerfallMessageBox || ui.TopWindow is DaggerfallInventoryWindow;
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            yield return new WaitForSecondsRealtime(1f);
            Check(reward && running() == null, "quests: handing the head to the Marshal pays the reward and ends the quest");
            Check(FortHeads.Carried(fort) == null, "quests: the Marshal keeps the head");
            Check(gm.PlayerEntity.FactionData.GetReputation(court) >= repBefore + 5,
                "quests: reputation with the Marshal's court rises (" + repBefore + " to " + gm.PlayerEntity.FactionData.GetReputation(court) + ")");

            // About 30 days on, a new band holds the fort: a new lord, so the Marshals can send the player there again.
            // 1.0.2: one of the band dies first; the new band's arrival clears the dead (FortLevel.Regarrison).
            var before = host.GetLevel(fort); int killed = 0;
            if (before != null && before.isActiveAndEnabled)
                foreach (var e in before.GetComponentsInChildren<DaggerfallEnemy>().Where(x => x.name.EndsWith(" inhabitant")).Take(1))
                { ((EnemyEntity)e.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0); killed++; }
            yield return new WaitForSecondsRealtime(1.5f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            int other = fort == FortMod.LocationId ? FortMod.BriarhookId : FortMod.LocationId;
            if (host.Travel(other).StartsWith("Travelling to")) yield return Wait(host);
            Check(FortQuests.LordSlain(fort), "quests: the fort is still clear before the month is out");
            DaggerfallUnity.Instance.WorldTime.Now.RaiseTime((FortLevel.RegarrisonDays + 1) * 86400);
            if (host.Travel(fort).StartsWith("Travelling to")) yield return Wait(host);
            level = host.GetLevel(fort);
            Check(level != null && level.Leader != null && !FortQuests.LordSlain(fort) && level.Regarrisoned > 0,
                "quests: " + FortMod.SiteName(fort) + " is re-garrisoned after " + FortLevel.RegarrisonDays + " days (" + (level == null ? 0 : level.Regarrisoned) + " raiders and a new lord)");
            int deadLeft = level == null ? -1 : level.GetComponentsInChildren<DaggerfallEnemy>(true).Count(x => x.name.EndsWith(" inhabitant") && x.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0);
            Check(deadLeft == 0, "quests: the new band arrives with the old band's dead cleared (" + killed + " killed, " + deadLeft + " left)");
            yield return ExerciseQuestKinds(host);   // batch 1 (FortQuestKindsTest.cs)
            yield return ExerciseBatch2(host);   // batch 2 (FortQuestBatch2Test.cs)
            yield return ExerciseBatch4(host);   // batch 4 (FortQuestBatch4Test.cs)
            yield return ExerciseBatch3(host);   // batch 3 (FortQuestBatch4Test.cs)
        }
    }
}
