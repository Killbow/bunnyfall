using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;

namespace FortsOfDaggerfall
{
    // "fortquests" mode, batch 2 (0.21.2): the noble's daughter, the ransom, the defence, the deserter and the nervous man.
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseBatch2(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; int region = gm.PlayerGPS.CurrentRegionIndex;
            System.Func<string, Quest> running = name => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name);
            var questor = default(StaticNPC.NPCData);
            int lordFort = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id));
            int townFort = FortQuests.Facts.Values.Where(f => f.Town).Select(f => f.Id).First();
            var parse = new[] { FortQuests.Deserter, FortQuests.Nervous, FortQuests.Occupied }.Select(n => FortQuests.FortQuest(n, 0, 0))
                .Concat(new[] { FortQuests.Ransom, FortQuests.Daughter }.Select(n => FortQuests.FortQuest(n, lordFort, 0)))
                .Concat(FortQuests.Defences.Select(n => FortQuests.FortQuest(n, townFort, 0))).ToArray();
            Check(parse.All(q => q != null), "batch 2: the deserter, nervous man, occupied town, ransom, daughter and four defence quests parse (" + parse.Count(q => q != null) + "/" + parse.Length + ")");

            // The noble's daughter: caged, unhurt, freed by opening her cage.
            foreach (int fort in FortQuests.LordForts.Where(id => !FortQuests.LordSlain(id)).ToList())
            {
                if (!host.Travel(fort).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var level = host.GetLevel(fort);
                if (level == null || level.CageSpots.Count == 0) continue;
                yield return StartQuest(FortQuests.Daughter, fort, region, d => questor = d);
                var quest = running(FortQuests.Daughter);
                yield return new WaitForSecondsRealtime(1.5f);
                var captive = quest == null ? null : FortQuestCaptive.Of(quest.UID);
                var body = captive == null ? null : captive.Body;
                var enemy = body == null ? null : body.GetComponent<DaggerfallEnemy>();
                Check(enemy != null && FortSoldierRegistry.LadyNobleIds.Contains(enemy.MobileUnit.Enemy.ID), "daughter: a noble lady sits in a cage at " + FortMod.SiteName(fort));
                if (body == null) break;
                var entity = body.GetComponent<DaggerfallEntityBehaviour>().Entity;
                entity.CurrentHealth = 1; yield return null; yield return null;
                Check(entity.CurrentHealth == entity.MaxHealth, "daughter: she cannot be hurt");
                var cage = level.CageSpots.OrderBy(c => (level.transform.TransformPoint(c.Places[0]) - body.transform.position).sqrMagnitude).First();
                cage.Mover.Open(); yield return new WaitForSecondsRealtime(6f);
                Check(quest.GetTask(new Symbol("_freed_")).IsTriggered, "daughter: opening her cage frees her; her family's entourage will fetch her");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running(FortQuests.Daughter) == null, "daughter: the Marshal rewards her rescue");
                break;
            }

            // The ransom: the garrison holds its fire; the lord takes the purse; the soldier walks free.
            int ransomFort = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id) && id != lordFort);
            int goldBefore = gm.PlayerEntity.GoldPieces;
            yield return StartQuest(FortQuests.Ransom, ransomFort, region, d => questor = d);
            var ransom = running(FortQuests.Ransom);
            int purse = gm.PlayerEntity.GoldPieces - goldBefore;
            Check(ransom != null && purse > 0, "ransom: the Marshal hands over a purse of " + purse + " gold");
            if (ransom != null && host.Travel(ransomFort).StartsWith("Travelling to"))
            {
                yield return Wait(host); yield return new WaitForSecondsRealtime(2f);
                var level = host.GetLevel(ransomFort);
                var parley = level == null || level.Leader == null ? null : level.Leader.GetComponent<FortParley>();
                bool calm = level != null && level.GetComponentsInChildren<EnemyMotor>().Where(m => m.GetComponent<FortUnharmed>() == null && m.GetComponent<FortSoldier>() == null).All(m => !m.IsHostile);
                Check(parley != null && calm, "ransom: at " + FortMod.SiteName(ransomFort) + " the garrison holds its fire and the lord will talk");
                Check(level != null && (level.Gate == null || level.Gate.Motion.State.Target > 3f), "ransom: the gate stands open for the purse bearer");
                if (parley != null)
                {
                    int gold = gm.PlayerEntity.GoldPieces;
                    parley.Ransom.Pay("The bandit lord"); yield return new WaitForSecondsRealtime(1f);
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1.5f);   // the thanks pause the quest
                    Check(gm.PlayerEntity.GoldPieces == gold - purse && ransom.GetTask(new Symbol("_freed_")).IsTriggered, "ransom: paying the lord frees the soldier");
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                    yield return Report(questor);
                    Check(running(FortQuests.Ransom) == null, "ransom: the Marshal rewards the soldier's return");
                    // 1.0.3: a second ransom; the cage opened before the lord is paid ends the parley.
                    yield return StartQuest(FortQuests.Ransom, ransomFort, region, d => questor = d);
                    var again = running(FortQuests.Ransom);
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(2f);
                    var held = again == null ? null : FortQuestCaptive.Of(again.UID);
                    var cell = held == null || held.Body == null ? null : level.CageSpots.Where(c => c.Mover != null)
                        .OrderBy(c => Vector3.Distance(level.transform.TransformPoint(c.Places[0]), held.Body.transform.position)).FirstOrDefault();
                    if (cell != null) cell.Mover.Open();
                    yield return new WaitForSecondsRealtime(3f);
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1.5f);   // the captive's thanks pause the quests
                    var parley2 = level.Leader == null ? null : level.Leader.GetComponent<FortParley>();
                    Check(cell != null && parley2 != null && parley2.Ransom.Broken, "ransom: opening the cage before paying ends the parley (quest " + (again != null) +
                        ", captive " + (held != null && held.Body != null) + ", cage " + (cell != null) + ", freed " + (held != null && held.FreedFromCage) + ")");
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                    if (again != null) again.EndQuest();
                }
            }

            // Defend the fort: six orcs in a friendly town fort's courtyard.
            yield return StartQuest(FortQuests.Defences[1], townFort, region, d => questor = d);
            var defence = running(FortQuests.Defences[1]);
            if (defence != null && host.Travel(townFort).StartsWith("Travelling to"))
            {
                yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
                var level = host.GetLevel(townFort);
                var raiders = level == null ? new QuestResourceBehaviour[0] : level.GetComponentsInChildren<QuestResourceBehaviour>().Where(r => r.QuestUID == defence.UID).ToArray();
                Check(raiders.Length == 6, "defence: an orc war party (" + raiders.Length + ") attacks " + FortMod.SiteName(townFort));
                foreach (var r in raiders) ((EnemyEntity)r.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                yield return new WaitForSecondsRealtime(2.5f);
                Check(defence.GetTask(new Symbol("_held_")).IsTriggered, "defence: killing the war party saves the fort");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running(FortQuests.Defences[1]) == null, "defence: the Marshal rewards the defence");
            }
            else Check(false, "defence: the quest starts and its fort can be reached");

            // The deserter: a soldier of the Marshal's region under the deserter's name. Killed: his head to the Marshal.
            yield return StartQuest(FortQuests.Deserter, 0, region, d => questor = d);
            var deserter = running(FortQuests.Deserter);
            var dfoe = deserter == null ? null : deserter.GetFoe(new Symbol("_dfoe_"));
            var dperson = deserter == null ? null : deserter.GetPerson(new Symbol("_deserter_"));
            Check(dfoe != null && (int)dfoe.FoeType == FortSoldierRegistry.ForRegion(gm.PlayerGPS.CurrentRegionName) && dperson != null && QuestFort.FoeName(dfoe) == dperson.DisplayName,
                "deserter: " + (dperson == null ? "?" : dperson.DisplayName) + " is a soldier of " + gm.PlayerGPS.CurrentRegionName);
            if (dfoe != null)
            {
                dfoe.IncrementKills(); yield return new WaitForSecondsRealtime(2f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(2f);
                Check(FortHeads.Carried(QuestFort.FoeName(dfoe)) != null, "deserter: his head (" + QuestFort.FoeName(dfoe) + "'s Head) is in the pack");
                yield return Report(questor);
                // 1.0.4: the quest machine may need a few more ticks (it stops while a popup is up): wait for it, do not race it.
                for (int w = 0; w < 12 && running(FortQuests.Deserter) != null; w++) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(0.5f); }
                Check(running(FortQuests.Deserter) == null, "deserter: his head ends the hunt");
            }
            // Let go: he pays, the Marshal does not.
            yield return StartQuest(FortQuests.Deserter, 0, region, d => questor = d);
            deserter = running(FortQuests.Deserter);
            if (deserter != null)
            {
                int gold = gm.PlayerEntity.GoldPieces, rep = gm.PlayerEntity.FactionData.GetReputation(questor.factionID);
                deserter.GetTask(new Symbol("_spare_")).Start();
                yield return new WaitForSecondsRealtime(1.5f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1.5f);
                Check(running(FortQuests.Deserter) == null && gm.PlayerEntity.GoldPieces > gold && gm.PlayerEntity.FactionData.GetReputation(questor.factionID) < rep,
                    "deserter: let go, he pays his savings and the Marshal's court thinks less of you");
            }

            // The nervous man: hidden behind a house in a village; he attacks when found.
            yield return StartQuest(FortQuests.Nervous, 0, region, d => questor = d);
            var nervous = running(FortQuests.Nervous);
            var village = nervous == null ? null : nervous.GetPlace(new Symbol("_village_"));
            var outlaw = nervous == null ? null : nervous.GetFoe(new Symbol("_outlaw_"));
            Check(outlaw != null && FortSoldierRegistry.IsOutlaw((int)outlaw.FoeType) && outlaw.Gender == Genders.Male,
                "nervous man: " + (outlaw == null ? "?" : QuestFort.FoeName(outlaw) + " is an outlaw (" + outlaw.FoeType + ") in a male prisoner's look"));
            if (village != null)
            {
                int mapId = village.SiteDetails.mapId & 0xfffff;   // the map pixel number, without the flag bits
                gm.StreamingWorld.TeleportToCoordinates(mapId % 1000, mapId / 1000, StreamingWorld.RepositionMethods.RandomStartMarker);
                yield return Wait(host); yield return new WaitForSecondsRealtime(3f);
                var man = Object.FindObjectsOfType<QuestResourceBehaviour>().FirstOrDefault(r => r.QuestUID == nervous.UID && r.TargetSymbol != null &&
                    r.TargetSymbol.Equals(new Symbol("_outlaw_")) && r.GetComponent<EnemyMotor>() != null);
                var motor = man == null ? null : man.GetComponent<EnemyMotor>();
                Check(man != null && man.GetComponent<FortNervous>() != null && motor != null && !motor.IsHostile,
                    "nervous man: he hides in " + village.SiteDetails.locationName + (man == null ? "" : " at " + man.transform.position));
                if (man != null)
                {
                    FortMod.Warp(man.transform.position + man.transform.forward * 2f, 0);
                    yield return new WaitForSecondsRealtime(1f);
                    Check(motor.IsHostile, "nervous man: found, he attacks");
                    var mobile = man.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy; var career = ((EnemyEntity)man.GetComponent<DaggerfallEntityBehaviour>().Entity).Career;
                    Check(FortSoldierRegistry.IsOutlaw(mobile.ID) && mobile.PrimaryAttackAnimFrames.Length >= 6 && career.Name == "Outlaw"
                        && career.Strength == DaggerfallEntity.GetClassCareerTemplate(ClassCareers.Rogue).Strength,
                        "nervous man: a rogue's stats and " + mobile.PrimaryAttackAnimFrames.Length + " attack frames (archive " + mobile.MaleTexture + ")");
                    ((EnemyEntity)man.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                    yield return new WaitForSecondsRealtime(2f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                    yield return Report(questor);
                    Check(running(FortQuests.Nervous) == null, "nervous man: his head ends the hunt");
                }
            }
            else Check(false, "nervous man: the quest names a village");

            // The occupied town: 4-7 soldiers of one other region and their captain in that region's Marshal look hold a hamlet.
            yield return StartQuest(FortQuests.Occupied, 0, region, d => questor = d);
            var occupied = running(FortQuests.Occupied);
            var hamlet = occupied == null ? null : occupied.GetPlace(new Symbol("_town_"));
            var band = occupied == null ? null : occupied.GetFoe(new Symbol("_band_"));
            var captain = occupied == null ? null : occupied.GetFoe(new Symbol("_leader_"));
            string from = band == null ? "?" : QuestFort.FoeName(band);
            Check(occupied != null && !FortQuests.NamesFort(occupied), "occupied town: the hamlet is no fort (" + (hamlet == null ? "?" : hamlet.SiteDetails.locationName) + ")");
            Check(band != null && captain != null && band.SpawnCount >= 4 && band.SpawnCount <= 7 && (int)band.FoeType == FortSoldierRegistry.ForRegion(from)
                && (int)captain.FoeType == FortSoldierRegistry.MarshalFor(from) && from != gm.PlayerGPS.CurrentRegionName,
                "occupied town: " + (band == null ? "?" : band.SpawnCount + " soldiers of " + from + " under " + QuestFort.FoeName(captain)));
            if (hamlet != null && band != null)
            {
                int mapId = hamlet.SiteDetails.mapId & 0xfffff;
                gm.StreamingWorld.TeleportToCoordinates(mapId % 1000, mapId / 1000, StreamingWorld.RepositionMethods.RandomStartMarker);
                yield return Wait(host); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(3f);
                var occupiers = Object.FindObjectsOfType<QuestResourceBehaviour>().Where(r => r.QuestUID == occupied.UID && r.GetComponent<EnemyMotor>() != null).ToArray();
                var ids = occupiers.Select(r => r.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.ID).ToArray();
                int bow = FortSoldierRegistry.ArcherFor((int)band.FoeType);   // 1.0.7: every fourth man of the band is its archer
                Check(occupiers.Length == band.SpawnCount + 1 && ids.Count(i => i == (int)band.FoeType || i == bow) == band.SpawnCount && ids.Count(i => i == bow) == band.SpawnCount / 4
                    && ids.Count(i => i == (int)captain.FoeType) == 1 && occupiers.All(r => r.GetComponent<EnemyMotor>().IsHostile),
                    "occupied town: " + occupiers.Length + " hostile occupiers in " + hamlet.SiteDetails.locationName + " (" + ids.Count(i => i == bow) + " archers)");
                var asked = FortOccupy.Of(occupied.UID);
                Check(asked != null && asked.Said != null && asked.Said[0].Contains(QuestFort.FoeName(captain)) && FortHide.TopicInfo(occupied, new Symbol("_rumour_")) != null,
                    "occupied town: townsfolk can be asked about the occupying soldiers (" + (asked == null || asked.Said == null ? "no answer" : asked.Said[0]) + ")");
                // 1.0.3: the captain hides 80 m off; his band dies; he comes out to the player.
                var chief = occupiers.FirstOrDefault(r => r.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.ID == (int)captain.FoeType);
                if (chief != null)
                {
                    var cc = chief.GetComponent<CharacterController>(); if (cc != null) cc.enabled = false;
                    chief.transform.position = gm.PlayerObject.transform.position + Vector3.forward * 80f + Vector3.up * 2f; if (cc != null) cc.enabled = true;
                }
                foreach (var r in occupiers.Where(r => r != chief)) ((EnemyEntity)r.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                // The deaths count over a few frames (a busy streaming frame can take a second): wait for them, then for the rally.
                for (float t = 0; t < 8 && band.KillCount < band.SpawnCount; t += 0.25f) { DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(0.25f); }
                yield return new WaitForSecondsRealtime(2f);
                Check(!occupied.GetTask(new Symbol("_freed_")).IsTriggered, "occupied town: not free while one of them lives");
                float near = chief == null ? -1 : Vector3.Distance(chief.transform.position, gm.PlayerObject.transform.position);
                Check(chief != null && near < 45f && chief.GetComponent<EnemyMotor>().IsHostile, "occupied town: with his band dead the captain comes out to the player, hostile (" + Mathf.RoundToInt(near) + " m)");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
                foreach (var r in occupiers.Where(r => r == chief)) ((EnemyEntity)r.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                yield return new WaitForSecondsRealtime(2.5f);
                Check(occupied.GetTask(new Symbol("_freed_")).IsTriggered, "occupied town: killing the band and its captain frees " + hamlet.SiteDetails.locationName
                    + " (kills " + band.KillCount + "/" + band.SpawnCount + " + " + captain.KillCount + "/1, paused " + GameManager.IsGamePaused + ")");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running(FortQuests.Occupied) == null, "occupied town: the Marshal pays for the town's freedom");
            }
            else Check(false, "occupied town: the quest names a hamlet");

            // 1.0.3: a dead questor ends his unfinished quests.
            yield return StartQuest(FortQuests.Deserter, 0, region, d => questor = d);
            var orphan = running(FortQuests.Deserter);
            var dead = new GameObject("Test dead Marshal").AddComponent<FortNoble>();
            dead.Npc = MarshalStandIn(region); staticNpcData.SetValue(dead.Npc, questor); dead.Title = "The test Marshal";
            int ended = FortNoble.FailQuestsOf(dead);
            yield return new WaitForSecondsRealtime(1f);
            Check(orphan != null && ended == 1 && running(FortQuests.Deserter) == null, "questor death: his quest ends (" + ended + ")");
            Object.Destroy(dead.gameObject);
        }
    }
}
