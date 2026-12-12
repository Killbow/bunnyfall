using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using Wenzil.Console;

namespace FortsOfDaggerfall
{
    // "fortwayside" mode (1.1.0): with Living World installed, a Wayside Politics field battle (Daggerfall against Sentinel) beside
    // the start: its plain-looking soldiers and archers wear Forts colours of their army's region, commanders are Marshals, the rest
    // stay Wayside's, and the entity, team and Wayside's death hook survive the swap. Then both options off: a second battle stays
    // all Wayside's.
    public static partial class FortSelfTest
    {
        static bool waysideMode;
        const string WaysideRoot = "Wayside Politics - local military presence";

        static List<GameObject> WaysideSoldiers()
        {
            var root = GameObject.Find(WaysideRoot); if (root == null) return new List<GameObject>();
            return Enumerable.Range(0, root.transform.childCount).Select(i => root.transform.GetChild(i).gameObject)
                .Where(g => g.activeInHierarchy && FortWayside.ActorType != null && g.GetComponent(FortWayside.ActorType) != null).ToList();
        }

        // Living World opens windows of its own (war reports, journal leads) that pause the game; the test keeps it running.
        static IEnumerator WaysideRun(float seconds)
        {
            float until = Time.realtimeSinceStartup + seconds; string last = null;
            while (Time.realtimeSinceStartup < until)
            {
                var top = DaggerfallUI.UIManager.TopWindow;
                string name = top == null ? null : top.GetType().Name;
                if (name != null && name != "DaggerfallHUD" && name != last) { Debug.Log("[Forts] wayside: closing window " + name + " (paused " + GameManager.IsGamePaused + ")"); last = name; }
                DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false);
                yield return new WaitForSecondsRealtime(0.25f);
            }
        }

        static IEnumerator ExerciseWayside(FortMod host)
        {
            var gm = GameManager.Instance;
            Check(FortWayside.Available, "wayside: Wayside Politics is loaded and ready");
            if (!FortWayside.Available) yield break;
            gm.PlayerEntity.GodMode = true;
            Debug.Log("[Forts] wayside: wayside_battle said: " + ConsoleCommandsDatabase.ExecuteCommand("wayside_battle", "120", "Daggerfall", "Sentinel"));
            yield return WaysideRun(8);
            var soldiers = WaysideSoldiers();
            Debug.Log("[Forts] wayside: root " + (GameObject.Find(WaysideRoot) != null) + ", dressed so far " + FortWayside.Dressed.Count + ", timeScale " + Time.timeScale + ", paused " + GameManager.IsGamePaused);
            Check(soldiers.Count >= 10, "wayside: a field battle stands near the player (" + soldiers.Count + " soldiers)");
            if (soldiers.Count == 0) yield break;
            var flags = BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public;
            int dressed = 0, natives = 0, wrong = 0, marshals = 0, commanders = 0, kept = 0, broken = 0, teams = 0, archers = 0, redguards = 0;
            foreach (var s in soldiers)
            {
                var interaction = s.GetComponent(FortWayside.ActorType);
                string armyId = interaction.GetType().GetField("armyId", flags).GetValue(interaction) as string;
                int index = (int)interaction.GetType().GetField("index", flags).GetValue(interaction);
                var combatant = s.GetComponent(FortWayside.CombatantType);
                string role = combatant != null ? combatant.GetType().GetProperty("Role").GetValue(combatant, null) as string : null;
                int id = s.GetComponentInChildren<MobileUnit>().Enemy.ID;
                bool forts = FortWayside.Dressed.Contains(s), native = FortWayside.Native(armyId, index);
                if (forts) dressed++;
                if (FortSoldierRegistry.IsArcher(id)) archers++;
                if (FortSoldierRegistry.IsRedguard(id) || id == FortSoldierRegistry.HammerfellArcherId || (FortSoldierRegistry.IsMarshal(id) && id >= FortSoldierRegistry.FirstHammerfellMarshalId)) redguards++;
                if (role == "Commander") { commanders++; if (FortSoldierRegistry.IsMarshal(id)) marshals++; }
                else if (native && FortWayside.KindFor(role, "Daggerfall", true) != 0) { natives++; if (!forts) wrong++; }
                else if (forts) wrong++;
                else kept++;
                if (!forts) continue;
                // the swap kept Wayside's entity (its OnDeath hook) and battle team, and the corpse is the Forts one
                var behaviour = s.GetComponent<DaggerfallEntityBehaviour>();
                if (combatant != null && combatant.GetType().GetField("observedEntity", flags).GetValue(combatant) != behaviour.Entity) broken++;
                var team = behaviour.Entity.Team;
                if (combatant != null && team != MobileTeams.Magic && team != MobileTeams.KnightsAndMages) teams++;
                if (s.GetComponentInChildren<MobileUnit>().Enemy.CorpseTexture != FortSoldierRegistry.Register(id).CorpseTexture) broken++;
            }
            Debug.Log("[Forts] wayside: dressed " + dressed + " (archers " + archers + ", Hammerfell " + redguards + "), commanders " + commanders +
                " (Marshals " + marshals + "), plain-look soldiers " + natives + ", kept Wayside's " + kept);
            Debug.Log("[Forts] wayside: skipped " + string.Join(", ", FortWayside.Skipped.Select(k => k.Key + "=" + k.Value).ToArray()));
            Check(dressed > 0 && wrong == 0, "wayside: exactly Wayside's plain-looking soldiers and archers wear Forts colours (" + dressed + " dressed, " + wrong + " wrong)");
            Check(commanders == 0 || marshals == commanders, "wayside: every commander is a Marshal (" + marshals + "/" + commanders + ")");
            Check(kept > 0, "wayside: Wayside's own soldier art stays on the rest (" + kept + ")");
            Check(broken == 0 && teams == 0, "wayside: dressed soldiers keep Wayside's entity and battle team and get the Forts corpse (" + broken + " broken, " + teams + " off-team)");
            Check(redguards > 0 && redguards < dressed, "wayside: Sentinel's army wears Hammerfell colours, Daggerfall's High Rock (" + redguards + " of " + dressed + ")");
            // look at it
            var centre = soldiers.Aggregate(Vector3.zero, (a, s) => a + s.transform.position) / soldiers.Count;
            var look = Quaternion.LookRotation(centre - gm.MainCamera.transform.position).eulerAngles;
            Face(look.y, 5);
            yield return WaysideRun(3);
            Shot("wayside-battle");
            // the fight runs on Wayside's AI and DFU's
            gm.DisableAI = false;
            yield return WaysideRun(25);
            int fallen = soldiers.Count(s => s == null || !s.activeInHierarchy || s.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0);
            Debug.Log("[Forts] wayside: after 25 s of battle " + fallen + " of " + soldiers.Count + " have fallen");
            Shot("wayside-fight");
            gm.DisableAI = true;

            // options off: a second battle stays all Wayside's
            FortWayside.Soldiers = false; FortWayside.Marshals = false; int before = FortWayside.Dressed.Count;
            ConsoleCommandsDatabase.ExecuteCommand("wayside_battle", "120", "Daggerfall", "Sentinel");
            yield return WaysideRun(6);
            Check(FortWayside.Dressed.Count == before, "wayside: with both options off no new soldier wears Forts colours (" + (FortWayside.Dressed.Count - before) + ")");
            FortWayside.Soldiers = true; FortWayside.Marshals = true;
            gm.PlayerEntity.GodMode = false;
        }
    }
}
