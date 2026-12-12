using System;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner 2026-11-22): with Daggerfall Living World's Wayside Legends, the player's fort campaign enters its history: fort lords
    // and nobles become Legends figures, their deaths, cleared forts, conquests, retakes, freed captives and the Duke's Daughter's ending
    // become regional events (news, the Book of Legends, townsfolk talk), and story flags (fod.*) let its quests react. Mod messages only,
    // as the Wayside modules talk among themselves (LIVING_WORLD_INTEGRATION.md): no reference to the suite, silent when Legends is
    // absent, disabled, not ready or answers nothing (it is an alpha).
    internal static class FortLegends
    {
        const string Source = "Forts of Daggerfall", Title = "Wayside Legends";
        static Mod Legends
        {
            get
            {
                var manager = ModManager.Instance; if (manager == null) return null;
                var mod = manager.GetMod(Title);
                return mod != null && mod.Enabled && mod.IsReady && mod.MessageReceiver != null ? mod : null;
            }
        }
        internal static bool Available { get { return Legends != null; } }
        static object Ask(string message, params object[] payload)
        {
            var mod = Legends; if (mod == null) return null;
            object answer = null;
            try { ModManager.Instance.SendModMessage(mod.Title, message, payload, (reply, data) => { if (reply == message + "Result") answer = data; }); }
            catch (Exception e) { Debug.LogWarning("[Forts] Wayside Legends " + message + " failed: " + e.Message); }
            return answer;
        }
        static string PlayerName { get { return GameManager.Instance.PlayerEntity.Name; } }
        static string FortId(int fort, string role) { return "fort:" + fort + ":" + role; }

        // kind: one of Legends' words (slain, captured, sacked, rescued, deed, ...). Importance 1-9.
        internal static void Record(string kind, string actorId, string actorName, string otherId, string otherName, int fort, string sentence, int importance)
        {
            if (!Available) return;
            Ask("LegendsRecord", Source, kind, actorId, actorName, otherId, otherName, FortMod.SiteRegion(fort), FortMod.SiteName(fort), sentence, importance);
        }
        // role: a Legends role (Noble, Outlaw, Guildmaster, ...); institution shapes the figure's character (Legends' psyche).
        internal static void Figure(int fort, string role, string name, string legendsRole, string institution)
        {
            if (!Available) return;
            Ask("LegendsFigure", Source, FortId(fort, role), name, legendsRole, FortMod.SiteRegion(fort), null, null, institution);
        }
        internal static void Flag(string key, int value) { if (Available) Ask("LegendsFlagSet", key, value); }

        // --- Forts' events ------------------------------------------------------------------------------------------------------
        internal static void LordSlain(int fort, string title, bool orcs)
        {
            if (!Available) return;
            string place = FortMod.SiteName(fort);
            Ask("LegendsFigureDied", Source, FortId(fort, "lord"), "player", PlayerName, FortMod.SiteRegion(fort), place,
                string.Format("{0}, {1} of {2}, was slain by {3}.", title, orcs ? "warchief" : "bandit lord", place, PlayerName));
            Record("deed", "player", PlayerName, null, null, fort, string.Format("{0} cleared {1} of its {2}.", PlayerName, place, orcs ? "orc warband" : "brigands"), 5);
            Flag("fod.fort." + fort + ".cleared", 1);
        }
        internal static void Conquered(int fort, string region, bool raider)
        {
            Record("captured", null, null, null, null, fort, string.Format("{0}, once held by {1}, was taken for {2}.", FortMod.SiteName(fort), raider ? "raiders" : "a rival realm", region), 6);
            Flag("fod.fort." + fort + ".taken", 1);
        }
        internal static void Retaken(int fort)
        {
            Record("captured", null, null, null, null, fort, string.Format("Raiders retook {0}; its new garrison was driven out.", FortMod.SiteName(fort)), 5);
            Flag("fod.fort." + fort + ".taken", 0);
        }
        internal static void CaptivesFreed(int fort, int count)
        {
            Record("rescued", "player", PlayerName, null, null, fort, string.Format("{0} freed {1} at {2}.", PlayerName, count > 1 ? count + " captured soldiers" : "a captured soldier", FortMod.SiteName(fort)), 3);
        }
        internal static void MainQuestEnded(int ending)
        {
            if (!Available) return;
            Flag("fod.mainquest.ending", ending);
            Ask("LegendsRecord", Source, "deed", "player", PlayerName, null, null, null, null,
                ending == 1 ? string.Format("{0} brought Lady Karis back to Duke Vocco.", PlayerName) : string.Format("{0} stood with Lady Karis against Duke Vocco, who yielded.", PlayerName), 7);
        }
    }
}
