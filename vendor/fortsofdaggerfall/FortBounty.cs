using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Questing;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.7 (owner, 2026-11-23): a Bounty Warden in every Fighters Guild hall. She pays the Guild's bounty on the heads of fort lords -
    // bandit leaders and orc warchiefs (FortHeadItem with a fort) - that no contract is waiting for: a head an active quest asks for
    // (its "toting fort head for" / "take fort head for" steps name the head's fort), or a quest foe's head (outlaw, deserter, beast),
    // goes to that quest instead. Owner: only a lord who is a quest target; a quest that merely names his fort does not block. Each head is worth 120-250 gold (1.0.8 owner: was 200; fixed per
    // head), scaled by the player's Mercantile (x0.75 at 0, x1 at 50, x1.25 at 100); selling trains Mercantile. She fights in melee
    // only. Attacking her is assault, killing her murder and a heavy loss with the Fighters Guild; a slain warden stays dead
    // (FortSave.DeadMarshals, key "bounty:<map>:<building>"). Placed again on each visit, like the Marshal; the owner's four looks.
    public partial class TownSoldiers
    {
        public FortSoldier BountyWarden { get; private set; }
        void ManBountyWarden(DFLocation location, int buildingKey, Transform parent, List<Vector3> spots, Vector3 player)
        {
            string key = "bounty:" + MarshalKey(location, buildingKey);
            var dead = FortMod.Instance.Data.DeadMarshals;
            if ((dead != null && dead.Contains(key)) || spots.Count == 0) { Debug.Log("[Forts] Bounty Warden: none in " + location.Name + " (dead " + (dead != null && dead.Contains(key)) + ", spots " + spots.Count + ")"); return; }
            int kind = FortSoldierRegistry.FirstBountyWardenId + (int)((uint)(location.MapTableData.MapId * 31 + buildingKey) % FortSoldierRegistry.BountyWardenLooks);
            // 1.0.8 (owner: "if they did spawn they were invisible"): the nearest free spot could lie behind a wall or on another storey
            // (up to 6 m). Now the nearest the player can see from where he came in, on his own floor; else the nearest at all.
            Vector3 eye = GameManager.Instance.MainCamera.transform.position; float feet = player.y - 0.9f;
            int pick = spots.FindIndex(p => Mathf.Abs(p.y - feet) < 1.2f &&
                !Physics.Linecast(eye, p + Vector3.up * 1.3f, ~0, QueryTriggerInteraction.Ignore));
            if (pick < 0) pick = 0;
            Vector3 at = spots[pick]; spots.RemoveAt(pick);
            var soldier = Spawn(kind, at, parent);
            if (soldier == null) return;
            soldier.Posted = true;
            Vector3 face = player - at; face.y = 0;
            soldier.PostYaw = face.sqrMagnitude > 0.01f ? Quaternion.LookRotation(face).eulerAngles.y : 0;
            BountyWarden = soldier;
            soldier.gameObject.AddComponent<FortBountyWarden>().Soldier = soldier;
            var watch = soldier.gameObject.AddComponent<MarshalWatch>();
            watch.Key = key; watch.GuildLoss = FortBountyWarden.ReputationLoss;
            watch.AssaultText = "You have attacked the Bounty Warden! The Fighters Guild will hear of this.";
            Debug.Log("[Forts] Bounty Warden: " + kind + " in the Fighters Guild of " + location.Name + ", " + Vector3.Distance(at, player).ToString("0.0") + " m from the door" + (Mathf.Abs(at.y - feet) < 1.2f ? "" : " (another floor)"));
        }
    }

    public class FortBountyWarden : MonoBehaviour, IPlayerActivable
    {
        public const int ReputationLoss = 30, MinPrice = 120, MaxPrice = 250;
        internal FortSoldier Soldier;

        public void Activate(RaycastHit hit)
        {
            var gm = GameManager.Instance;
            if (Soldier == null || Soldier.Hostile || GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth <= 0) return;
            var mode = gm.PlayerActivate.CurrentMode;
            if (mode == PlayerActivateModes.Info) { DaggerfallUI.SetMidScreenText("Bounty Warden of the Fighters Guild"); return; }
            if (mode != PlayerActivateModes.Grab && mode != PlayerActivateModes.Talk) return;
            if (hit.distance > PlayerActivate.StaticNPCActivationDistance) { DaggerfallUI.SetMidScreenText(TextManager.Instance.GetLocalizedText("youAreTooFarAway")); return; }
            Offer();
        }

        // Fort lords' heads in the pack that no active quest is waiting for.
        internal static List<FortHeadItem> Collectable()
        {
            var items = GameManager.Instance.PlayerEntity.Items; var heads = new List<FortHeadItem>();
            for (int i = 0; i < items.Count; i++) { var head = items.GetItem(i) as FortHeadItem; if (head != null && !QuestHead(head)) heads.Add(head); }
            return heads;
        }
        internal static bool QuestHead(FortHeadItem head)
        {
            if (head.Fort == 0) return true;   // a quest foe's head: always its contract's
            var machine = QuestMachine.Instance; if (machine == null) return false;
            foreach (ulong uid in machine.GetAllActiveQuests())
            {
                var quest = machine.GetQuest(uid);
                if (quest == null || quest.QuestComplete) continue;
                foreach (var state in quest.GetTaskStates())
                {
                    var task = quest.GetTask(state.symbol); if (task == null) continue;
                    foreach (var action in task.Actions)
                    {
                        var given = action as FortHeadGiven; var taken = action as FortHeadTaken;
                        var symbol = given != null ? given.Place : taken != null ? taken.Place : null;
                        var site = symbol == null ? null : quest.GetPlace(symbol);
                        if (site != null && FortMod.SiteAtMap(site.SiteDetails.mapId) == head.Fort) return true;
                    }
                }
            }
            return false;
        }
        internal static int Price(FortHeadItem head)
        {
            int bounty = MinPrice + (int)(head.UID % (ulong)(MaxPrice - MinPrice + 1));
            int mercantile = Mathf.Clamp(GameManager.Instance.PlayerEntity.Skills.GetLiveSkillValue(DFCareer.Skills.Mercantile), 0, 100);
            return Mathf.RoundToInt(bounty * (0.75f + mercantile / 200f));
        }

        void Offer()
        {
            var heads = Collectable();
            var items = GameManager.Instance.PlayerEntity.Items; int promised = 0;
            for (int i = 0; i < items.Count; i++) { var head = items.GetItem(i) as FortHeadItem; if (head != null && QuestHead(head)) promised++; }
            if (heads.Count == 0)
            {
                FortText.Box(promised > 0
                    ? "The warden shakes her head. \"That one is promised. Take it to whoever put up the contract; the Guild doesn't pay twice.\""
                    : "\"Bring me the head of a bandit leader or an orc warchief and the Guild will pay its bounty. Heads promised in a contract go to whoever set it.\"");
                return;
            }
            int total = heads.Sum(h => Price(h));
            string list = string.Join(", ", heads.Select(h => h.ItemName).ToArray());
            var box = new DaggerfallMessageBox(DaggerfallUI.UIManager, DaggerfallUI.UIManager.TopWindow);
            box.SetText(FortText.Rows("The warden looks over " + list + ". \"" + (heads.Count == 1 ? "That one's" : "Those are") + " worth " + total +
                " gold to the Guild.\"" + (promised > 0 ? " (" + promised + " other head" + (promised == 1 ? " is" : "s are") + " promised in a contract.)" : "") + "\n\nHand over the head" + (heads.Count == 1 ? "?" : "s?")));
            box.AddButton(DaggerfallMessageBox.MessageBoxButtons.Yes); box.AddButton(DaggerfallMessageBox.MessageBoxButtons.No);
            box.OnButtonClick += (sender, button) =>
            {
                sender.CloseWindow();
                if (button == DaggerfallMessageBox.MessageBoxButtons.Yes) Pay(heads);
            };
            box.Show();
        }
        internal static int Pay(List<FortHeadItem> heads)
        {
            var player = GameManager.Instance.PlayerEntity; int total = 0;
            foreach (var head in heads)
            {
                if (!player.Items.Contains(head)) continue;
                total += Price(head); player.Items.RemoveItem(head);
                player.TallySkill(DFCareer.Skills.Mercantile, 1);
            }
            player.GoldPieces += total;
            DaggerfallUI.AddHUDText("The Bounty Warden pays you " + total + " gold.", 4);
            Debug.Log("[Forts] Bounty paid: " + heads.Count + " heads, " + total + " gold");
            return total;
        }
    }
}
