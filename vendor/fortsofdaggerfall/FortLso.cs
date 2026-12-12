using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.9d (user report, owner): Language Skills Overhaul answers a click on any non-hostile enemy with its own questions (and tries
    // to pacify hostile ones), so the Marshal and the Bounty Warden never offered their work. Owner: LSO's pacification and questions
    // are for Forts' plain soldiers and archers only. LSO acts on the Activate key's release and passes over an actor whose pacify
    // attempts are spent: on the press, the Forts character in the crosshair gets LSO's ConversationHistory with its attempts spent,
    // and on the release the line LSO prints for it is taken off the HUD (and its question list closed, in LSO's sheathed-weapon mode).
    public class FortLso : MonoBehaviour
    {
        const float LsoRay = 76.8f;   // LanguageSkillsOverhaulMod.RayDistance
        static Type history; static PropertyInfo attempts, loadId; static FieldInfo rows, picked; static bool looked;
        DaggerfallEntityBehaviour marked;

        internal static FortLso Instance { get; private set; }
        internal static void Init() { Instance = FortMod.Instance.gameObject.AddComponent<FortLso>(); }
        internal static bool Loaded { get { return Find(); } }

        static bool Find()
        {
            if (!looked)
            {
                looked = true;
                foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
                {
                    try { history = assembly.GetType("Assets.Scripts.MacadaynuMods.ConversationHistory"); } catch (Exception) { }
                    if (history != null) break;
                }
                attempts = history == null ? null : history.GetProperty("PacifyAttempts");
                loadId = history == null ? null : history.GetProperty("LoadID");
                rows = typeof(PopupText).GetField("textRows", BindingFlags.Instance | BindingFlags.NonPublic);
                picked = typeof(DaggerfallListPickerWindow).GetField("OnItemPicked", BindingFlags.Instance | BindingFlags.NonPublic);
                if (history != null) Debug.Log("[Forts] Language Skills Overhaul found: its pacification leaves Forts' own characters to Forts" + (attempts == null ? " (no PacifyAttempts: not handled)" : ""));
            }
            return history != null && attempts != null;
        }

        // Forts' own characters (Marshals, Bounty Wardens, nobles, lords, warchiefs, prisoners, outlaws...), not its plain soldiers and archers.
        internal static bool Protected(int id)
        {
            return FortSoldierRegistry.IsSoldier(id) && !FortSoldierRegistry.IsArcher(id) && id != FortSoldierRegistry.RedguardId && !FortSoldierRegistry.ArcherSoldierKinds.Contains(id);
        }

        void Update()
        {
            if (!GameManager.Instance.IsPlayingGame() || InputManager.Instance.IsPaused || !InputManager.Instance.ActionStarted(InputManager.Actions.ActivateCenterObject)) return;
            if (!Find()) { enabled = false; return; }   // LSO not installed
            Mark();
        }
        // The Forts character in the crosshair, if any, is no one LSO talks to or pacifies (true: one was marked).
        internal bool Mark()
        {
            marked = null;
            if (!Find()) return false;
            var eye = GameManager.Instance.MainCamera; RaycastHit hit;
            if (eye == null || !Physics.Raycast(new Ray(eye.transform.position, eye.transform.forward), out hit, LsoRay)) return false;
            var body = hit.transform.GetComponent<DaggerfallEntityBehaviour>();
            var enemy = body == null ? null : body.GetComponent<DaggerfallEnemy>();
            if (enemy == null || enemy.MobileUnit == null || !Protected(enemy.MobileUnit.Enemy.ID)) return false;
            var talk = body.GetComponent(history) ?? body.gameObject.AddComponent(history);
            attempts.SetValue(talk, 1000, null);
            if (loadId != null) loadId.SetValue(talk, enemy.LoadID, null);
            marked = body;
            return true;
        }

        void LateUpdate()
        {
            if (marked == null || !InputManager.Instance.ActionComplete(InputManager.Actions.ActivateCenterObject)) return;
            marked = null;
            var list = rows == null ? null : rows.GetValue(DaggerfallUI.Instance.DaggerfallHUD.PopupText) as LinkedList<TextLabel>;
            if (list != null)
                foreach (var row in list.Where(r => r.Text.EndsWith(" is no longer interested.") || r.Text == "You can't pacify enemies with your weapon drawn.").ToList())
                    list.Remove(row);
            var top = DaggerfallUI.UIManager.TopWindow as DaggerfallListPickerWindow;
            var handlers = top == null || picked == null ? null : picked.GetValue(top) as Delegate;
            if (handlers != null && handlers.GetInvocationList().Any(d => d.Method.DeclaringType != null && d.Method.DeclaringType.FullName.Contains("LanguageSkillsOverhaul")))
                top.CloseWindow();
        }
    }
}
