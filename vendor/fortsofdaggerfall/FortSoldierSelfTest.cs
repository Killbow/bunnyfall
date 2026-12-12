using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // "fortsoldier" mode: Daggerfall soldiers in a fort town, through registration, behaviour, sprite setting and save/load.
    public static partial class FortSelfTest
    {
        static bool soldierMode;
        // World streaming can rebuild the fort after arrival; always ask the live fort for its soldiers.
        // Arrival popups can leave the game paused; behaviour checks need running time.
        static void Run() { DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); }
        static List<FortSoldier> LiveSoldiers() { var t = Nearest(); return t == null ? new List<FortSoldier>() : t.Soldiers.Where(s => s != null && s.isActiveAndEnabled).ToList(); }
        static IEnumerator ExerciseSoldiers(FortMod host, SaveLoadManager saves, string unique, List<int> keys)
        {
            var gm = GameManager.Instance; var player = gm.PlayerEntity; gm.DisableAI = false; player.GodMode = true;
            var mobile = EnemyBasics.Enemies.FirstOrDefault(e => e.ID == FortSoldierRegistry.Id);
            Check(FortSoldierRegistry.Registered && mobile.MaleTexture == 9342 && DaggerfallEntity.IsClassEnemyId(FortSoldierRegistry.Id),
                "soldier: enemy 1220 is registered as a class enemy with the vanilla-resolution sprites by default");
            Check(TextManager.Instance.GetLocalizedEnemyName(FortSoldierRegistry.Id) == FortSoldierRegistry.Name, "soldier: shows as \"Daggerfall Soldier\"");
            Check(QuestMachine.Instance.FoesTable.HasValue(FortSoldierRegistry.Name), "soldier: quests can name the soldier as a foe");
            yield return Visit(host, "highcross"); var town = Nearest();
            Check(town != null && town.Plan.Town, "soldier: Highcross is a fort town"); if (town == null) yield break;
            yield return new WaitForSecondsRealtime(1.5f);
            int folk = town.Plan.Decorations.Count(d => d.Faction != 0 && d.Model == 0 && string.IsNullOrEmpty(d.BannerMaterial));
            var soldiers = town.Soldiers.Where(s => s != null).ToList();
            Debug.Log("[Forts] Highcross townsfolk " + folk + ", soldiers " + soldiers.Count);
            Check(soldiers.Count == (folk + 1) / 2 && soldiers.Count > 0 && soldiers.All(s => ((EnemyEntity)s.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.ID == FortSoldierRegistry.Id),
                "soldier: half of the townsfolk are Daggerfall soldiers");
            // 1.0.7 (owner): the town's archers hold its walls (some walking them) and one or two its keep roof; none in the garrison.
            System.Func<FortSoldier, int> idOf = a => ((EnemyEntity)a.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.ID;
            System.Func<FortSoldier, float> heightOf = a => town.transform.InverseTransformPoint(a.Home).y;
            var bows = town.Archers.Where(a => a != null).ToList(); int bow = FortSoldierRegistry.ArcherFor(FortSoldierRegistry.Id);
            int onWall = bows.Count(a => heightOf(a) > 5.2f && heightOf(a) < 7f), onRoof = bows.Count(a => Mathf.Abs(heightOf(a) - town.KeepTop.y) < 0.5f);
            Check(bows.Count >= 2 && bows.All(a => idOf(a) == bow) && onWall >= 2 && onRoof <= 2 && onWall + onRoof == bows.Count && soldiers.All(s => !FortSoldierRegistry.IsArcher(idOf(s))),
                "archers: Highcross's " + FortSoldierRegistry.NameOf(bow) + "s hold its walls (" + onWall + ", " + bows.Count(a => a.GetComponent<FortPatrol>() != null) +
                " walking them) and keep roof (" + onRoof + "); none in the garrison");
            if (soldiers.Count == 0) yield break;
            Check(soldiers.All(s => !s.Hostile && s.GetComponent<DaggerfallEntityBehaviour>().Entity.Team == MobileTeams.PlayerAlly), "soldier: soldiers start peaceful, on the player's side");
            float height = soldiers[0].GetComponent<CharacterController>().height; Debug.Log("[Forts] Soldier height " + height);
            Check(height > 1.85f && height < 2.2f, "soldier: sprite gives a vanilla-warrior height (" + height.ToString("0.00") + " m)");
            Run(); yield return new WaitForSecondsRealtime(2); Run(); soldiers = LiveSoldiers(); town = Nearest();
            Debug.Log("[Forts] Live soldiers " + soldiers.Count + ", all listed " + town.Soldiers.Count);
            var starts = soldiers.Select(s => s.transform.position).ToList();
            for (int t = 0; t < 3; t++) { Run(); yield return new WaitForSecondsRealtime(3); foreach (var s in soldiers) Debug.Log("[Forts] Soldier " + s.name + " " + s.State + " moved=" + Vector3.Distance(s.transform.position, starts[soldiers.IndexOf(s)]).ToString("0.00")); }
            Check(soldiers.Where((s, i) => Vector3.Distance(s.transform.position, starts[i]) > .5f).Any(), "soldier: soldiers wander about the town");

            soldiers = LiveSoldiers(); if (soldiers.Count == 0) yield break; var watch = soldiers[0]; FortMod.Warp(watch.transform.position + watch.transform.forward * 3 + Vector3.down * .9f, watch.transform.eulerAngles.y + 180);
            yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("soldier-vanilla");
            FortSoldierRegistry.SetSprites(false); yield return new WaitForSecondsRealtime(.6f);
            Check(watch.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.MaleTexture == 9340, "soldier: the setting switches live soldiers to HD sprites");
            yield return new WaitForEndOfFrame(); Shot("soldier-hd"); FortSoldierRegistry.SetSprites(true);

            // A monster near a soldier: the soldier takes it on.
            FortMod.Warp(town.Arrival, town.ArrivalYaw); yield return new WaitForSecondsRealtime(.5f);
            // Wild spawns (a passing bear) would keep the soldier busy; clear them so the test rat is the only monster.
            foreach (var wild in Object.FindObjectsOfType<DaggerfallEnemy>()) if (wild.GetComponent<FortSoldier>() == null) Object.Destroy(wild.gameObject);
            yield return null;
            var rat = GameObjectHelper.CreateEnemy("Test rat", MobileTypes.Rat, town.transform.InverseTransformPoint(watch.transform.position + watch.transform.forward * 2.5f) + Vector3.up, MobileGender.Unspecified, town.transform, MobileReactions.Hostile);
            var ratBody = rat.GetComponent<DaggerfallEntityBehaviour>(); int ratHealth = ratBody.Entity.CurrentHealth;
            float until = Time.realtimeSinceStartup + 15;
            Debug.Log("[Forts] Rat test: " + watch.State + " rat-dist=" + Vector3.Distance(rat.transform.position, watch.transform.position).ToString("0.0"));
            while (ratBody != null && ratBody.Entity.CurrentHealth == ratHealth && Time.realtimeSinceStartup < until) { Run(); yield return null; }
            Check(ratBody == null || ratBody.Entity.CurrentHealth < ratHealth, "soldier: a soldier fights a monster that comes near");
            if (rat != null) Object.Destroy(rat);
            yield return new WaitForSecondsRealtime(1);

            // Attack one: it and its comrades nearby turn on the player.
            Run(); watch.GetComponent<EnemyMotor>().MakeEnemyHostileToAttacker(gm.PlayerEntityBehaviour); yield return new WaitForSecondsRealtime(.5f); Run(); yield return new WaitForSecondsRealtime(.5f);
            Check(watch.Hostile && watch.GetComponent<DaggerfallEntityBehaviour>().Entity.Team != MobileTeams.PlayerAlly, "soldier: attacking a soldier makes it hostile");
            Check(soldiers.Where(s => s != watch && Vector3.Distance(s.transform.position, watch.transform.position) < 25).All(s => s.Hostile), "soldier: nearby soldiers join in");
            // Nobody turns on the angered comrade, near or far; hostile soldiers go for the player.
            bool comradeTargeted = false;
            for (float end = Time.realtimeSinceStartup + 4; Time.realtimeSinceStartup < end; )
            {
                Run(); yield return null;
                foreach (var s in LiveSoldiers())
                {
                    var target = s.GetComponent<EnemySenses>().Target;
                    if (target != null && target.GetComponent<FortSoldier>() != null) { comradeTargeted = true; Debug.Log("[Forts] Soldier targets comrade: " + s.State); }
                }
            }
            Check(!comradeTargeted, "soldier: no soldier attacks a comrade the player angered");
            Check(LiveSoldiers().Where(s => s.Hostile).All(s => s.GetComponent<EnemySenses>().Target == gm.PlayerEntityBehaviour || s.GetComponent<EnemySenses>().Target == null), "soldier: hostile soldiers target the player");

            saves.Save(player.Name, unique + "-soldier"); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(player.Name, unique + "-soldier"); Check(key >= 0, "soldier: native checkpoint in Highcross"); if (key < 0) yield break; keys.Add(key);
            saves.Load(key); yield return Wait(host); Run(); yield return new WaitForSecondsRealtime(1.5f); Run(); yield return new WaitForSecondsRealtime(.5f); town = Nearest();
            var loaded = town.Soldiers.Where(s => s != null).ToList();
            Check(loaded.Count == soldiers.Count && loaded.Any(s => s.Hostile), "soldier: native load restores the soldiers and their hostility");
            Check(town.Archers.Count(a => a != null) == bows.Count, "archers: native load restores the wall and roof archers (" + town.Archers.Count(a => a != null) + ")");

            if (loaded.Count > 0)
            {
                var vb = loaded[0].GetComponent<DaggerfallEntityBehaviour>(); vb.Entity.SetHealth(0); Run(); yield return new WaitForSecondsRealtime(2);
                var body = Object.FindObjectsOfType<DaggerfallLoot>().FirstOrDefault(l => l.TextureArchive == FortSoldierRegistry.CorpseArchive);
                Check(body != null, "soldier: a slain soldier leaves the bloody corpse");
                if (body != null) { FortMod.Warp(body.transform.position + Vector3.back * 2.5f, 0); yield return new WaitForSecondsRealtime(.6f); yield return new WaitForEndOfFrame(); Shot("soldier-corpse"); }
            }
            gm.DisableAI = true; player.GodMode = false;
        }
    }
}
