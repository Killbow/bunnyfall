using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;

namespace FortsOfDaggerfall
{
    // "fortquests" mode, batch 1 (0.21.2): the Marshal's other fort quests and the Fighters Guild bounty, each played to its end.
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseQuestKinds(FortMod host)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; var gps = gm.PlayerGPS;
            int region = gps.CurrentRegionIndex;
            CheckVoccoSword();
            var names = new[] { FortQuests.Warband, FortQuests.Ballistas, FortQuests.Scout }.Concat(FortQuests.Beasts).ToArray();
            int anyFort = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id));
            Check(names.All(n => FortQuests.FortQuest(n, anyFort, 0) != null) && gm.QuestListsManager.GetQuest("FODFOB01") != null,
                "quest kinds: every Marshal quest and the Fighters Guild bounty parse; the guild list is registered");
            var offered = new HashSet<string>();
            for (int i = 0; i < 40; i++) { var q = FortQuests.OfferMarshal(0, new System.Random(i)); if (q != null) offered.Add(q.QuestName.StartsWith("FODMHB") ? "beast" : q.QuestName); }
            Check(offered.Contains(FortQuests.Warband) && offered.Contains(FortQuests.Ballistas) && offered.Contains(FortQuests.Scout) && offered.Contains("beast"),
                "quest kinds: the Marshal offers warband, ballistas, scouting and beast hunts (" + string.Join(", ", offered.ToArray()) + ")");

            System.Func<string, Quest> running = name => qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name);
            var questor = default(StaticNPC.NPCData);

            // Hunt the beast: a giant in a ruined fort; its head goes to the Marshal.
            int lair = FortQuests.Facts.Values.Where(f => f.Lair).Select(f => f.Id).First();
            yield return StartQuest(FortQuests.Beasts[0], lair, region, d => questor = d);
            var beastQuest = running(FortQuests.Beasts[0]);
            Check(beastQuest != null, "beast: the hunt starts for " + FortMod.SiteName(lair));
            if (beastQuest != null && host.Travel(lair).StartsWith("Travelling to"))
            {
                yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
                var level = host.GetLevel(lair);
                var beast = level == null ? null : level.GetComponentsInChildren<QuestResourceBehaviour>().FirstOrDefault(r => r.QuestUID == beastQuest.UID);
                var beastEnemy = beast == null ? null : beast.GetComponent<DaggerfallEnemy>();
                Check(beastEnemy != null && beastEnemy.MobileUnit.Enemy.ID == (int)MobileTypes.Giant, "beast: a giant waits in the courtyard of " + FortMod.SiteName(lair));
                if (beastEnemy != null)
                {
                    ((EnemyEntity)beast.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
                    yield return new WaitForSecondsRealtime(2f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                    var foe = beastQuest.GetFoe(new Symbol("_beast_"));
                    var head = foe == null ? null : FortHeads.Carried(QuestFort.FoeName(foe));
                    Check(head != null && head.Orc, "beast: its head (" + (head == null ? "none" : head.ItemName) + ", bulky sack) is in the pack");
                    yield return Report(questor);
                    Check(running(FortQuests.Beasts[0]) == null && (foe == null || FortHeads.Carried(QuestFort.FoeName(foe)) == null), "beast: the head ends the hunt and the Marshal keeps it");
                }
            }

            // Silence the ballistas: a bandit or orc fort with crewed tower ballistas.
            bool silenced = false;
            foreach (int fort in FortQuests.LordForts.Where(id => !FortQuests.LordSlain(id) && !FortQuests.Facts[id].Timber).ToList())
            {
                if (!host.Travel(fort).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var level = host.GetLevel(fort);
                if (level == null || level.Ballistas.Count(b => b != null && b.CrewAlive) == 0) continue;
                yield return StartQuest(FortQuests.Ballistas, fort, region, d => questor = d);
                var quest = running(FortQuests.Ballistas);
                Check(quest != null && !quest.GetTask(new Symbol("_silenced_")).IsTriggered, "ballistas: the engines of " + FortMod.SiteName(fort) + " still shoot");
                foreach (var b in level.Ballistas) if (b != null && b.Crew != null) ((EnemyEntity)b.Crew.Entity).SetHealth(0);
                yield return new WaitForSecondsRealtime(2f);
                Check(quest != null && quest.GetTask(new Symbol("_silenced_")).IsTriggered, "ballistas: killing every crew silences them");
                DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                yield return Report(questor);
                Check(running(FortQuests.Ballistas) == null, "ballistas: the Marshal pays for the silenced engines");
                silenced = true; break;
            }
            Check(silenced, "ballistas: a fort with crewed ballistas was found");

            // Scout the fort: the top of the keep, its lord alive.
            int target = FortQuests.LordForts.First(id => !FortQuests.LordSlain(id));
            yield return StartQuest(FortQuests.Scout, target, region, d => questor = d);
            var scout = running(FortQuests.Scout);
            if (scout != null && host.Travel(target).StartsWith("Travelling to"))
            {
                yield return Wait(host);
                var level = host.GetLevel(target);
                Check(level != null && !level.OnKeepTop(gm.PlayerObject.transform.position), "scout: arriving at " + FortMod.SiteName(target) + " is not yet scouting it");
                if (level != null)
                {
                    FortMod.Warp(level.transform.TransformPoint(level.KeepTop + Vector3.up * 0.2f), 0);
                    yield return new WaitForSecondsRealtime(2f);
                    Check(scout.GetTask(new Symbol("_scouted_")).IsTriggered && running(FortQuests.Scout) != null, "scout: standing on the top of the keep is the scouting done");
                    DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                    yield return Report(questor);
                    Check(running(FortQuests.Scout) == null && !FortQuests.LordSlain(target), "scout: the report ends the quest with the lord alive");
                }
            }
            else Check(false, "scout: the quest starts and its fort can be reached");

            // The Fighters Guild bounty: an outlaw with a bandit leader's look and nickname; his head closes the contract.
            yield return StartQuest("FODFOB01", 0, region, d => questor = d);
            var bounty = running("FODFOB01");
            var outlaw = bounty == null ? null : bounty.GetFoe(new Symbol("_outlaw_"));
            var outlawLook = outlaw == null ? null : FortLeaders.Look((int)outlaw.FoeType);
            Check(outlawLook != null && outlawLook.Style != LeaderStyle.Warchief && !string.IsNullOrEmpty(QuestFort.FoeName(outlaw)),
                "bounty: the outlaw is " + (outlaw == null ? "missing" : QuestFort.FoeName(outlaw) + ", a bandit leader's look (" + (int)outlaw.FoeType + ")"));
            if (outlaw != null)
            {
                outlaw.IncrementKills();
                yield return new WaitForSecondsRealtime(1.5f); DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(1f);
                var head = FortHeads.Carried(QuestFort.FoeName(outlaw));
                Check(head != null && !head.Orc, "bounty: the dead outlaw's head (" + (head == null ? "none" : head.ItemName) + ") is in the pack");
                yield return Report(questor);
                Check(running("FODFOB01") == null && FortHeads.Carried(QuestFort.FoeName(outlaw)) == null, "bounty: handing over the head closes the contract");
            }
        }

        // The Sword of Vocco (owner): an ebony shortsword with a fire strike, Short Blade, health regeneration and feather weight.
        static void CheckVoccoSword()
        {
            var sword = FortRewards.SwordOfVocco();
            var keys = sword.LegacyEnchantments == null ? new string[0] : sword.LegacyEnchantments.Select(e => e.type.ToString()).ToArray();
            Check(sword.ItemName == FortRewards.VoccoSwordName && sword.NativeMaterialValue == (int)DaggerfallWorkshop.Game.Items.WeaponMaterialTypes.Ebony &&
                sword.TemplateIndex == (int)DaggerfallWorkshop.Game.Items.Weapons.Shortsword && keys.Length == 4 && keys.Contains("CastWhenStrikes") &&
                keys.Contains("EnhancesSkill") && keys.Contains("RegensHealth") && keys.Contains("FeatherWeight"),
                "reward: the " + sword.ItemName + " is an ebony shortsword enchanted with " + string.Join(", ", keys));
        }

        // Starts a quest as if offered by a Marshal (fort quests) or a guild (fort 0), then lets its start-up run.
        static IEnumerator StartQuest(string name, int fort, int region, System.Action<StaticNPC.NPCData> questor)
        {
            var qm = QuestMachine.Instance; var marshal = MarshalStandIn(region);
            qm.LastNPCClicked = marshal; questor(marshal.Data);
            var quest = FortQuests.FortQuest(name, fort, marshal.Data.factionID);   // as the Marshal's offer does (fort 0 = fort-less; foes recast)
            if (quest != null) qm.StartQuest(quest);
            yield return new WaitForSecondsRealtime(1f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
            yield return new WaitForSecondsRealtime(1.5f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
        }
        // The questor is clicked (a stand-in carrying the questor's record), the reward taken.
        static IEnumerator Report(StaticNPC.NPCData record)
        {
            var marshal = MarshalStandIn(GameManager.Instance.PlayerGPS.CurrentRegionIndex);
            staticNpcData.SetValue(marshal, record);
            QuestMachine.Instance.LastNPCClicked = marshal;
            yield return new WaitForSecondsRealtime(2f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
            yield return new WaitForSecondsRealtime(1f);
        }
    }
}
