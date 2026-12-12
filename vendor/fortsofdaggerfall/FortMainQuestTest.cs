using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;

namespace FortsOfDaggerfall
{
    // "fortmainquest" mode (0.22.0): "The Duke's Daughter" start to finish, both endings. Vocco's offer through the real window; each
    // stop at its real fort (FoD people clicked through FortMainQuest.TryClick, as their click handlers do); the tavern scenes by
    // clicking the quest Persons; a checkpoint before Karis's choice, the Vocco ending, then a reload and the Karis ending.
    public static partial class FortSelfTest
    {
        static bool mainQuestMode;

        // DFU's "say" breaks its task: the task goes on one quest tick after each popup is closed, so close them several times.
        static IEnumerator Settle()
        {
            for (int i = 0; i < 8; i++) { yield return new WaitForSecondsRealtime(0.6f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); }
        }
        static Quest Part(string name) { var qm = QuestMachine.Instance; return qm.GetAllActiveQuests().Select(qm.GetQuest).FirstOrDefault(q => q != null && q.QuestName == name); }
        static bool Done(Quest quest, string task) { var t = quest == null ? null : quest.GetTask(new Symbol(task)); return t != null && t.IsTriggered; }
        // Diagnostics for a failed step: the quest's tasks, the UI and pause state.
        static void Dump(Quest quest, string why)
        {
            var ui = DaggerfallUI.UIManager;
            Debug.Log("[Forts] MQDUMP " + why + ": quest=" + (quest == null ? "none" : quest.QuestName + " complete=" + quest.QuestComplete + " tasks=" +
                string.Join(",", ((System.Collections.IDictionary)typeof(Quest).GetField("tasks", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(quest)).Values.Cast<Task>().Select(t => t.Symbol.Name + (t.IsTriggered ? "+" : "-")).ToArray())) +
                " top=" + (ui.TopWindow == null ? "none" : ui.TopWindow.GetType().Name) + " windows=" + ui.WindowCount + " paused=" + GameManager.IsGamePaused +
                " pack=" + string.Join("|", Enumerable.Range(0, GameManager.Instance.PlayerEntity.Items.Count).Select(i => GameManager.Instance.PlayerEntity.Items.GetItem(i).ItemName).ToArray()));
        }
        static bool Carrying(string name) { var items = GameManager.Instance.PlayerEntity.Items; for (int i = 0; i < items.Count; i++) if (items.GetItem(i).ItemName == name) return true; return false; }
        // A FoD person clicked while the quest waits on them (the quest listens each tick).
        static IEnumerator Click(string key, string what)
        {
            bool taken = false; float until = Time.realtimeSinceStartup + 5;
            while (!taken && Time.realtimeSinceStartup < until) { yield return new WaitForSecondsRealtime(0.3f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); taken = FortMainQuest.TryClick(key); }
            Check(taken, "main quest: " + what + " (click taken by the quest)");
            yield return Settle();
        }
        static IEnumerator Go(FortMod host, int fort)
        {
            Check(host.Travel(fort).StartsWith("Travelling to"), "main quest: travel to " + FortMod.SiteName(fort));
            yield return Wait(host); yield return new WaitForSecondsRealtime(1.5f);
        }
        static void KillQuestFoes(Quest quest, string symbol)
        {
            foreach (var linked in Object.FindObjectsOfType<QuestResourceBehaviour>())
                if (linked.QuestUID == quest.UID && linked.TargetSymbol != null && linked.TargetSymbol.Equals(new Symbol(symbol)))
                {
                    var e = linked.GetComponent<DaggerfallEntityBehaviour>();
                    if (e != null && e.Entity != null && e.Entity.CurrentHealth > 0) ((EnemyEntity)e.Entity).SetHealth(0);
                }
        }
        static IEnumerator SpawnedFoes(Quest quest, string symbol, int count, System.Action<List<QuestResourceBehaviour>> got)
        {
            // "create foe ... every 1 minutes": a game minute (about five real seconds) after the scene.
            float until = Time.realtimeSinceStartup + 50; List<QuestResourceBehaviour> found = null;
            while (Time.realtimeSinceStartup < until)
            {
                yield return new WaitForSecondsRealtime(1f);
                DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
                found = Object.FindObjectsOfType<QuestResourceBehaviour>().Where(l => l.QuestUID == quest.UID && l.TargetSymbol != null && l.TargetSymbol.Equals(new Symbol(symbol))).ToList();
                if (found.Count >= count) break;
            }
            got(found ?? new List<QuestResourceBehaviour>());
        }

        static IEnumerator ExerciseMainQuest(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance; var qm = QuestMachine.Instance; var ui = DaggerfallUI.UIManager; var player = gm.PlayerEntity;
            player.GodMode = true;   // unattended: the forts' garrisons fight back
            Check(FortMainQuest.Ending == 0 && !FortMainQuest.Running(), "main quest: a new game has not begun it");
            // 0.23.3 (owner): every fort is "Fort X" and starts hidden on the travel map, as vanilla dungeons do (quests reveal them).
            var named = FortMod.SiteIds.Where(id => { DaggerfallConnect.DFLocation loc; return host.Find(out loc, id) && loc.Name == FortMod.SiteName(id) && (loc.Name.StartsWith("Fort ") || loc.Name.EndsWith(" Fort")) && !loc.MapTableData.Discovered; }).Count();
            int shown = FortMod.SiteIds.Count(id => gm.PlayerGPS.HasDiscoveredLocation(FortMod.SiteMapId(id)) && id != FortMod.LocationId);
            Check(named == FortMod.SiteIds.Count() && shown == 0, "forts: all " + named + " of " + FortMod.SiteIds.Count() + " are named Fort X / <City> Fort and start hidden (" + shown + " already on the map)");
            // 0.23.2 (owner): Vocco's and Karis's own portraits, vanilla or HD as the Graphics > Sprites setting says.
            bool wasVanilla = FortSoldierRegistry.Vanilla;
            foreach (bool vanilla in new[] { true, false })
            {
                FortSoldierRegistry.SetSprites(vanilla);
                var v = KarenConversation.PortraitFor(FortSoldierRegistry.VoccoNobleId); var k = KarenConversation.PortraitFor(FortSoldierRegistry.LadyKarenId);
                int want = vanilla ? 64 : 512;
                Check(v != null && k != null && v.width == want && k.width == want && v.name.StartsWith("vocco_portrait") && k.name.StartsWith("karen_portrait"),
                    "portraits: Vocco and Karis have their own " + (vanilla ? "vanilla" : "HD") + " portraits (" + (v == null ? "none" : v.name + " " + v.width + " px, " + v.format) + ")");
            }
            FortSoldierRegistry.SetSprites(wasVanilla);
            // The owner's picks for the nobles and Marshals: every look resolves (DET/RMB faces load from their mods).
            var looks = FortSoldierRegistry.LadyNobleIds.Concat(FortSoldierRegistry.HammerfellLordIds).Concat(FortSoldierRegistry.HammerfellLadyIds)
                .Concat(new[] { FortSoldierRegistry.FirstMarshalId + 1, FortSoldierRegistry.FirstHammerfellMarshalId + 1 }).ToList();
            var missing = looks.Where(k => KarenConversation.VanillaFaceFor(k) < 0 && (KarenConversation.PortraitFor(k) == null || KarenConversation.PortraitFor(k).width != 64)).ToList();
            Check(missing.Count == 0, "portraits: all " + looks.Count + " noble and Marshal looks have their chosen portrait" + (missing.Count == 0 ? "" : " (missing: " + string.Join(", ", missing.Select(k => k.ToString()).ToArray()) + ")"));

            // Stop 1: Duke Vocco's Get Quest offers it through DFU's offer window.
            yield return Go(host, FortMainQuest.VoccoFort);
            var vocco = host.GetLevel(FortMainQuest.VoccoFort).GetComponentsInChildren<FortNoble>(true).FirstOrDefault(n => n.Soldier != null && n.Soldier.Kind == FortSoldierRegistry.VoccoNobleId);
            Check(vocco != null, "main quest: Duke Vocco is at Fort Vocco");
            if (vocco == null) yield break;
            qm.LastNPCClicked = vocco.Npc;
            var window = FortMainQuest.VoccoGetQuest(ui, vocco);
            yield return new WaitForSecondsRealtime(0.8f);
            var offered = window == null ? null : typeof(DaggerfallQuestPopupWindow).GetField("offeredQuest", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(window) as Quest;
            Check(offered != null && offered.QuestName == FortMainQuest.Part1 && ui.TopWindow is DaggerfallMessageBox, "main quest: Get Quest from Duke Vocco offers The Duke's Daughter");
            if (offered == null) yield break;
            typeof(DaggerfallQuestPopupWindow).GetMethod("OfferQuest_OnButtonClick", BindingFlags.Instance | BindingFlags.NonPublic)
                .Invoke(window, new object[] { ui.TopWindow, DaggerfallMessageBox.MessageBoxButtons.Yes });
            yield return Settle();
            var p1 = Part(FortMainQuest.Part1);
            var questor = p1 == null ? null : p1.GetAllResources(typeof(Person)).Cast<Person>().FirstOrDefault(p => p.IsQuestor);
            Check(p1 != null && questor != null && questor.DisplayName == "Duke Vocco", "main quest: accepted; the questor is " + (questor == null ? "nobody" : questor.DisplayName));
            if (p1 == null) yield break;
            Check(Carrying("Ashley's Portrait Miniature") && gm.PlayerGPS.HasDiscoveredLocation(FortMod.SiteMapId(FortMainQuest.TuskFort)),
                "main quest: the Duke's miniature is in the pack and Tuskhold is on the map");
            Check(p1.GetPerson(new Symbol("_vane_")).DisplayName == "Sergeant Edric Vane", "main quest: the survivor is Sergeant Edric Vane");
            Check(FortMainQuest.VoccoGetQuest(ui, vocco) == null, "main quest: Vocco offers it only once");
            yield return Settle();

            // Stop 2: Tuskhold's caged merchant.
            yield return Go(host, FortMainQuest.TuskFort);
            var tusk = host.GetLevel(FortMainQuest.TuskFort);
            var captive = FortQuestCaptive.Of(p1.UID); var body = captive == null ? null : captive.Body;
            Check(body != null, "main quest: a merchant waits in a cage at Tuskhold");
            if (body == null) yield break;
            var cage = tusk.CageSpots.OrderBy(c => (tusk.transform.TransformPoint(c.Places[0]) - body.transform.position).sqrMagnitude).FirstOrDefault();
            if (cage != null && (tusk.transform.TransformPoint(cage.Places[0]) - body.transform.position).sqrMagnitude < 9) cage.Mover.Open();
            else FortMod.Warp(body.transform.position + Vector3.forward * 1.5f, 180);
            yield return new WaitForSecondsRealtime(6f);
            Debug.Log("[Forts] MQDUMP cage " + (cage == null ? "none" : cage.Id + " state=" + cage.Mover.Motion.State.Value + " openAt=" + cage.OpenAt) + " body=" + (body == null ? "gone" : (body.transform.position - gm.PlayerObject.transform.position).magnitude.ToString("0.0") + " m"));
            if (!Done(p1, "_witness_")) Dump(p1, "witness");
            Check(Done(p1, "_witness_"), "main quest: freeing the merchant gives the lead to Vane's tavern");
            yield return Settle();
            var inn = p1.GetPlace(new Symbol("_inn_"));
            Check(inn != null && inn.SiteDetails.regionName == "Kambria", "main quest: Vane drinks in " + (inn == null ? "?" : inn.SiteDetails.buildingName + ", " + inn.SiteDetails.locationName + ", " + inn.SiteDetails.regionName));

            // Stop 3: Vane talks, the ruffian knifes him, his thugs attack.
            p1.GetPerson(new Symbol("_vane_")).SetPlayerClicked();
            yield return Settle();
            Check(Done(p1, "_vaneclicked_"), "main quest: Vane names Copper-Beard's men and is knifed");
            List<QuestResourceBehaviour> foes = null;
            yield return SpawnedFoes(p1, "_ruffian_", 1, f => foes = f);
            Check(foes.Count >= 1 && QuestFort.FoeName(p1.GetFoe(new Symbol("_ruffian_"))) == "Knuckles Marrow", "main quest: the ruffian Knuckles Marrow comes for you");
            KillQuestFoes(p1, "_ruffian_"); KillQuestFoes(p1, "_thugs_");
            yield return Settle();

            // Stop 4: the report; the Duke writes to a noble drawn at random.
            yield return Go(host, FortMainQuest.VoccoFort);
            yield return Click("vocco", "Duke Vocco hears of Bodius");
            yield return Settle();
            var p2 = Part(FortMainQuest.Part2);
            Check(Part(FortMainQuest.Part1) == null && p2 != null, "main quest: part 1 ends and part 2 begins");
            if (p2 == null) yield break;
            int noble = QuestFort.Fort(p2, new Symbol("_noble_"));
            Check(noble != 0 && FortQuests.Facts[noble].Town && FortMainQuest.NobleAlive(noble) && Carrying("Letter of Introduction"),
                "main quest: the letter is for the noble of " + FortMod.SiteName(noble) + " (" + FortMod.SiteRegion(noble) + ")");
            var draws = Enumerable.Range(0, 40).Select(i => FortMainQuest.PickNoble(new System.Random(i))).ToList();
            var towns = FortQuests.Facts.Values.Where(f => f.Town).Select(f => FortMod.SiteMapId(f.Id) % 1000).OrderBy(x => x).ToList();
            Check(draws.All(id => FortMod.SiteMapId(id) % 1000 <= towns[towns.Count / 2]) && draws.Distinct().Count() > 3,
                "main quest: the noble is drawn from the western town forts (" + draws.Distinct().Count() + " different in 40 draws)");

            // Stop 5: the noble takes the letter and gives the parley ring.
            yield return Go(host, noble);
            yield return Click(FortMainQuest.NobleKey(noble), "the noble of " + FortMod.SiteName(noble) + " reads Vocco's letter");
            if (!Carrying("Copper Parley Ring") || Carrying("Letter of Introduction")) Dump(p2, "ring");
            Check(Done(p2, "_ringgot_") && Carrying("Copper Parley Ring") && !Carrying("Letter of Introduction"), "main quest: the letter is taken, the copper parley ring given");

            // Stop 6: Bodius talks under the ring's truce; his price is paid.
            yield return Go(host, FortMainQuest.BodiusFort);
            var bodius = host.GetLevel(FortMainQuest.BodiusFort);
            yield return new WaitForSecondsRealtime(1f);
            var truce = bodius.GetComponent<FortTruceKeeper>();
            Check(truce != null && truce.Garrison.All(m => !m.IsHostile) && bodius.Warlord != null, "main quest: with the ring Bodius's garrison holds its fire");
            yield return Click("bodius", "Bodius admits he owned the noisy one");
            bool listening = false; float until = Time.realtimeSinceStartup + 5;
            while (!listening && Time.realtimeSinceStartup < until) { yield return new WaitForSecondsRealtime(0.3f); listening = FortMainQuest.Listening(FortMainQuest.DealKey); }
            player.GoldPieces = FortMainQuest.BodiusPrice - 1;
            Check(listening && !FortMainQuest.ChooseDeal("paid"), "main quest: Bodius names his price and turns away the short purse");
            yield return Settle();
            player.GoldPieces = FortMainQuest.BodiusPrice + 100;
            FortMainQuest.ChooseDeal("paid");
            yield return Settle();
            Check(Done(p2, "_paid_") && Done(p2, "_buyer_") && player.GoldPieces == 100, "main quest: paying 2500 gold buys the buyer's name (Moatham)");
            // 0.23.1 (owner): opening a cage with a prisoner in it breaks the truce; Bodius roars about his slaves.
            var stock = FortMod.Instance.Data.Prisoners.Where(pr => pr.Fort == bodius.LocationId && pr.State == FortPrisoner.Caged).Select(pr => pr.Cage).ToList();
            var slaveCage = bodius.CageSpots.FirstOrDefault(c => stock.Contains(c.Id));
            if (slaveCage != null)
            {
                slaveCage.Mover.Open(); yield return new WaitForSecondsRealtime(5f);
                Check(truce != null && truce.Broken && bodius.Warlord != null && bodius.Warlord.Roused && bodius.Warlord.RousedBy == "freed",
                    "main quest: opening a prisoner's cage breaks the truce at Fort Bodius (" + (bodius.Warlord == null ? "no warlord" : "Bodius " + bodius.Warlord.RousedBy) + ")");
                yield return Settle();
            }
            else Check(false, "main quest: Fort Bodius has a caged prisoner to free");

            // Stop 7: the Moatham chief's papers.
            yield return Go(host, FortMainQuest.MoathamFort);
            var moat = host.GetLevel(FortMainQuest.MoathamFort);
            Check(moat.Leader != null, "main quest: Moatham's chief is there");
            if (moat.Leader != null) ((EnemyEntity)moat.Leader.GetComponent<DaggerfallEntityBehaviour>().Entity).SetHealth(0);
            yield return new WaitForSecondsRealtime(2f); yield return Settle();
            Check(Done(p2, "_moathamdone_") && Carrying("Ransom Letter Drafts"), "main quest: the ransom drafts point east, to Craghold");

            // Stop 8: Craghold sacked, the false corpse, the survivor.
            yield return Go(host, FortMainQuest.CragFort);
            yield return new WaitForSecondsRealtime(1f); yield return Settle();
            var crag = host.GetLevel(FortMainQuest.CragFort);
            int alive = crag.GetComponentsInChildren<DaggerfallEnemy>().Count(e => e.GetComponent<FortUnharmed>() == null && e.GetComponent<FortSoldier>() == null &&
                !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID) && e.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth > 0);
            foreach (var e in crag.GetComponentsInChildren<DaggerfallEnemy>().Where(e => e.GetComponent<FortUnharmed>() == null && e.GetComponent<FortSoldier>() == null &&
                !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID) && e.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth > 0)) Debug.Log("[Forts] MQDUMP alive at Craghold: " + e.name + " id=" + e.MobileUnit.Enemy.ID);
            Check(Done(p2, "_sacked_") && alive == 0, "main quest: Fort Craghold lies sacked, its bandits dead (" + alive + " alive)");
            yield return new WaitForSecondsRealtime(1f);
            var lady = FortFallenLady.Of(p2.UID); var corpse = lady == null ? null : lady.Corpse;
            Check(corpse != null && corpse.Items.Count == 2, "main quest: a dead woman in a noble gown lies in the yard, with two keepsakes");
            if (corpse == null) yield break;
            while (corpse.Items.Count > 0) { var item = corpse.Items.GetItem(0); corpse.Items.RemoveItem(item); player.Items.AddItem(item); }
            yield return Settle();
            Check(Done(p2, "_lady_") && Carrying(FortMainQuest.LocketName) && Carrying("Ashley's Gown"), "main quest: Ashley's locket and gown taken");
            var survivor = FortFigure.Of(p2, "_survivor_");
            Check(survivor != null && survivor.Body != null, "main quest: a shaking survivor stands in the yard");
            yield return Click(FortFigure.Key(p2, new Symbol("_survivor_")), "the survivor says orcs took her alive");
            var p3 = Part(FortMainQuest.Part3);
            Check(Part(FortMainQuest.Part2) == null && p3 != null, "main quest: part 2 ends and part 3 begins");
            if (p3 == null) yield break;
            Check(Carrying(FortMainQuest.LocketName), "main quest: the locket outlives part 2 (made permanent)");
            var grushaInn = p3.GetPlace(new Symbol("_inn_"));
            Check(grushaInn != null && grushaInn.SiteDetails.regionName == "Koegria", "main quest: Grusha's tavern is in " + (grushaInn == null ? "?" : grushaInn.SiteDetails.locationName + ", " + grushaInn.SiteDetails.regionName));

            // Stop 9: Vocco sees the locket.
            yield return Go(host, FortMainQuest.VoccoFort);
            yield return Click("vocco", "Duke Vocco sees the let-out gown: she is alive");
            Check(Done(p3, "_lockettold_"), "main quest: the optional locket scene played");

            // Stop 10: Grusha and Karis's orcs.
            p3.GetPerson(new Symbol("_grusha_")).SetPlayerClicked();
            yield return Settle();
            yield return SpawnedFoes(p3, "_korcs_", 3, f => foes = f);
            var orcKinds = foes.Select(f => f.GetComponent<DaggerfallEnemy>()).Where(e => e != null).Select(e => e.MobileUnit.Enemy.ID).ToList();
            Check(foes.Count >= 3 && orcKinds.All(k => k == FortSoldierRegistry.KarenOrcId), "main quest: three orcs of the gold K attack (" + foes.Count + ")");
            KillQuestFoes(p3, "_korcs_");
            yield return new WaitForSecondsRealtime(1f); yield return Settle();
            Check(Done(p3, "_ambush_"), "main quest: the orcs' order is signed K; on to Ringmere");

            // Stop 11: Ringmere's old orc.
            yield return Go(host, FortMainQuest.RingFort);
            var ring = host.GetLevel(FortMainQuest.RingFort);
            yield return new WaitForSecondsRealtime(1f);
            var calm = ring.GetComponent<FortTruceKeeper>();
            Check(calm != null && calm.Garrison.All(m => !m.IsHostile) && FortFigure.Of(p3, "_oldorc_") != null && FortFigure.Of(p3, "_oldorc_").Body != null,
                "main quest: Ringmere's last orcs hold their fire; an old orc waits");
            yield return Click(FortFigure.Key(p3, new Symbol("_oldorc_")), "the old orc tells of Gurzog's death");

            // Stop 12: Lady Karis. Checkpoint before the choice.
            yield return Go(host, FortMainQuest.KarisFort);
            string name = unique + "-mainquest-choice";
            saves.Save(player.Name, name); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(player.Name, name);
            Check(key >= 0, "main quest: checkpoint before Karis's choice"); if (key < 0) yield break; keys.Add(key);

            yield return KarisChoice(host, "_refuse_");
            yield return VoccoEnding(host);

            saves.Load(key); yield return Wait(host);
            Check(FortMainQuest.Ending == 0 && Part(FortMainQuest.Part3) != null, "main quest: reloaded before the choice");
            yield return KarisChoice(host, "_join_");
            yield return KarisEnding(host);
            player.GodMode = false;
        }

        // Lady Karis tells her story and asks; the prompt's answer is played by starting its task (as DFU's prompt does).
        static IEnumerator KarisChoice(FortMod host, string answer)
        {
            var p3 = Part(FortMainQuest.Part3);
            bool taken = false; float until = Time.realtimeSinceStartup + 5;
            while (!taken && Time.realtimeSinceStartup < until) { yield return new WaitForSecondsRealtime(0.3f); DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); taken = FortMainQuest.TryClick("karis"); }
            // Her two speeches, then the yes/no prompt: close each as it comes.
            int boxes = 0;
            for (int i = 0; i < 8; i++)
            {
                yield return new WaitForSecondsRealtime(0.6f);
                if (DaggerfallUI.UIManager.TopWindow is DaggerfallMessageBox) boxes++;
                DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
            }
            if (!(taken && Done(p3, "_karismet_") && boxes >= 3)) Dump(p3, "karis taken=" + taken + " boxes=" + boxes);
            Check(taken && Done(p3, "_karismet_") && boxes >= 3 && !Done(p3, "_join_") && !Done(p3, "_refuse_"), "main quest: Lady Karis tells her story and asks the player to join her (" + boxes + " popups)");
            p3.GetTask(new Symbol(answer)).Start();
            Dump(p3, "after start " + answer);
            yield return Settle();
            Dump(Part(FortMainQuest.Part3), "after settle " + answer);
            string next = answer == "_join_" ? FortMainQuest.KarisEnd : FortMainQuest.VoccoEnd;
            Check(Part(FortMainQuest.Part3) == null && Part(next) != null, "main quest: " + (answer == "_join_" ? "joining her" : "refusing her") + " starts " + next);
        }

        static IEnumerator VoccoEnding(FortMod host)
        {
            var gm = GameManager.Instance; var q = Part(FortMainQuest.VoccoEnd);
            if (q == null) yield break;
            yield return Go(host, FortMainQuest.VoccoFort);
            yield return Click("vocco", "Duke Vocco calls the Marshal to the bridge");
            yield return new WaitForSecondsRealtime(1f);
            var siege = FortSiege.Of(q.UID);
            Check(siege != null && siege.Attackers != null && siege.Attackers.Count == 8 && siege.Karis != null, "main quest: Karis and eight orcs storm the bridge");
            if (siege == null || siege.Attackers == null) yield break;
            var magic = siege.Karis.GetComponent<LadyKarenMagic>();
            Check(magic != null && magic.ReadsFrames, "main quest: Karis's fire magic reads her sprite frames (" + (magic == null ? "no magic" : magic.UnitType) + ")");
            var allies = Object.FindObjectsOfType<FortSoldier>().Where(s => s.Follow == gm.PlayerObject.transform).ToList();
            Check(allies.Count >= 4 && allies.Any(s => s.Kind == FortSoldierRegistry.MarshalFor("Kambria")), "main quest: the Marshal of Kambria and Vocco soldiers hold the gate with you (" + allies.Count + ")");
            foreach (var a in siege.Attackers) if (a != null && a.Entity != null) ((EnemyEntity)a.Entity).SetHealth(0);
            var karis = siege.Karis.GetComponent<DaggerfallEntityBehaviour>().Entity;
            karis.CurrentHealth = karis.MaxHealth / 4;
            yield return new WaitForSecondsRealtime(1.5f);
            Check(siege.Karis.Yielded && karis.CurrentHealth > 0, "main quest: beaten, Karis yields alive");
            yield return Settle(); yield return Settle();
            Check(Part(FortMainQuest.VoccoEnd) == null && FortMainQuest.Ending == 1 && Carrying(FortRewards.VoccoSwordName), "main quest: Vocco ending - the Sword of Vocco, the quest over");
            yield return Go(host, FortMainQuest.KarisFort);
            Check(!host.GetLevel(FortMainQuest.KarisFort).GetComponentsInChildren<DaggerfallEnemy>().Any(e => e.MobileUnit.Enemy.ID == FortSoldierRegistry.LadyKarenId),
                "main quest: Karis no longer sits at Fort Karis");
            yield return Go(host, FortMainQuest.VoccoFort);
            Check(host.GetLevel(FortMainQuest.VoccoFort).GetComponentsInChildren<FortFigureBody>(true).Any(), "main quest: Karis lives at Fort Vocco, by her father's throne");
        }

        static IEnumerator KarisEnding(FortMod host)
        {
            var gm = GameManager.Instance; var q = Part(FortMainQuest.KarisEnd);
            if (q == null) yield break;
            // Inside the town by day, then wait for night, then the roof winch.
            yield return Go(host, FortMainQuest.VoccoFort);
            var now = DaggerfallUnity.Instance.WorldTime.Now;
            now.RaiseTime(((24 + 22 - now.Hour) % 24) * 3600);
            yield return new WaitForSecondsRealtime(2f);
            var level = host.GetLevel(FortMainQuest.VoccoFort);
            var storm = FortStorm.Of(q.UID);
            Check(now.IsNight && storm != null && !storm.Stormed, "main quest: night at Fort Vocco; nothing happens while the portcullis is down");
            level.Gate.MoveTo(4.2f, 100);
            yield return new WaitForSecondsRealtime(2f);
            storm = FortStorm.Of(q.UID);
            Check(storm != null && storm.Stormed && storm.Orcs != null && storm.Orcs.Count == 6 && storm.Vocco != null, "main quest: the raised portcullis lets six of Karis's orcs in");
            if (storm == null || storm.Vocco == null) yield break;
            Check(level.Soldiers.Where(s => s != null && s.isActiveAndEnabled).All(s => s.Hostile), "main quest: Vocco's soldiers turn on the player");
            var duke = storm.Vocco.GetComponent<DaggerfallEntityBehaviour>().Entity;
            duke.CurrentHealth = duke.MaxHealth / 4;
            yield return new WaitForSecondsRealtime(1.5f);
            Check(storm.Vocco.Yielded && duke.CurrentHealth > 0, "main quest: beaten, Duke Vocco yields alive");
            yield return Settle(); yield return Settle();
            Check(Part(FortMainQuest.KarisEnd) == null && FortMainQuest.Ending == 2, "main quest: Karis ending - she rules both forts, the quest over");
            Check(level.Soldiers.Where(s => s != null).All(s => !s.Hostile), "main quest: Vocco's soldiers lower their blades");
            // The allowance: a purse a week.
            int gold = gm.PlayerEntity.GoldPieces;
            FortMainQuest.PayAllowance();
            now.RaiseTime(8 * 86400);
            FortMainQuest.PayAllowance();
            yield return Settle();
            Check(gm.PlayerEntity.GoldPieces == gold + FortMainQuest.Allowance, "main quest: Karis's weekly allowance arrives (" + FortMainQuest.Allowance + " gold)");
            yield return Go(host, FortMainQuest.KarisFort);
            var karisFort = host.GetLevel(FortMainQuest.KarisFort).GetComponent<FortTruceKeeper>();
            Check(karisFort != null && karisFort.Permanent, "main quest: Fort Karis's orcs leave her partner be");
            yield return Go(host, FortMainQuest.VoccoFort);
            level = host.GetLevel(FortMainQuest.VoccoFort);
            var vocco = level.GetComponentsInChildren<FortNoble>(true).FirstOrDefault(n => n.Soldier.Kind == FortSoldierRegistry.VoccoNobleId);
            float off = vocco == null ? 999 : Vector3.Distance(vocco.transform.position, level.transform.TransformPoint(level.TowerChestSpot.Value));
            Check(vocco != null && off < 4, "main quest: Duke Vocco is kept in his keep tower (" + off.ToString("0.0") + " m from its top floor)");
        }
    }
}
