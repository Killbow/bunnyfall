using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 (owner): Bodius Copper-Beard, Fort Bodius's warlord (FortSoldierRegistry.BodiusId, a boss melee enemy). He stands
    // before his throne with his back to it and leaves the player be - until the player strikes him or takes anything from his
    // throne room. He belongs to a later questline, so he is placed once and kept (FortPopulation.Warlord).
    public partial class FortLevel
    {
        public Vector3 WarlordSpot { get; private set; } = new Vector3(float.NaN, 0, 0);
        public FortWarlord Warlord { get; private set; }
        void LinkWarlord(FortPopulation state)
        {
            if (Plan.Special != "Bodius" || float.IsNaN(WarlordSpot.x)) return;
            int kind = FortSoldierRegistry.BodiusId;
            GameObjectHelper.EnemyDict[kind] = FortSoldierRegistry.Register(kind);
            GameObject go;
            if (state.Warlord == 0)
            {
                go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, WarlordSpot + Vector3.up * 1.1f, MobileGender.Male, transform, MobileReactions.Passive);
                var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Warlord = DaggerfallUnity.NextUID;
                FortSoldierRegistry.Empower(go, kind);
            }
            else
            {
                var e = GetComponentsInChildren<DaggerfallEnemy>(true).FirstOrDefault(x => x.LoadID == state.Warlord);
                if (e == null || e.GetComponent<FortWarlord>() != null) return;   // dead (or already linked)
                go = e.gameObject;
                FortSoldierRegistry.Empower(go, kind, false);   // restored: level, skills and spells are not saved
            }
            // The throne room's riches: its coin heaps and treasure piles (loot containers on the first storey of the keep).
            float y = KeepLevel(1);
            var hoard = GetComponentsInChildren<DaggerfallLoot>(true).Where(l => Mathf.Abs(transform.InverseTransformPoint(l.transform.position).y - y) < 1.5f).ToList();
            Warlord = go.AddComponent<FortWarlord>().Init(transform.TransformPoint(WarlordSpot), transform.eulerAngles.y - 90, hoard);
        }
    }

    public class FortWarlord : MonoBehaviour, IPlayerActivable
    {
        Vector3 post; float facing; Dictionary<DaggerfallLoot, int> counts;
        EnemyMotor motor; EnemySenses senses; DaggerfallEnemy enemy; CharacterController body; DaggerfallEntityBehaviour entity;
        public bool Roused { get; private set; }
        public string RousedBy { get; private set; }
        public int Watched { get { return counts == null ? 0 : counts.Count; } }
        float check;
        public FortWarlord Init(Vector3 worldPost, float yaw, List<DaggerfallLoot> hoard)
        {
            post = worldPost; facing = yaw;
            counts = hoard.Where(l => l != null).ToDictionary(l => l, l => l.Items.Count);
            motor = GetComponent<EnemyMotor>(); senses = GetComponent<EnemySenses>(); enemy = GetComponent<DaggerfallEnemy>();
            body = GetComponent<CharacterController>(); entity = GetComponent<DaggerfallEntityBehaviour>();
            Roused = motor.IsHostile;
            return this;
        }
        void Update()
        {
            if (motor == null || entity.Entity.CurrentHealth <= 0) return;
            if (Roused) { motor.enabled = true; return; }
            if (motor.IsHostile) { Rouse("struck"); return; }   // DFU turns a passive enemy hostile when it is attacked
            motor.enabled = false;
            if (Time.deltaTime <= 0) return;
            Vector3 back = post - transform.position; back.y = 0;
            if (back.magnitude > 0.25f) { transform.rotation = Quaternion.LookRotation(back.normalized); enemy.MobileUnit.ChangeEnemyState(MobileStates.Move); body.SimpleMove(back.normalized * 1.2f); }
            else { transform.rotation = Quaternion.Euler(0, facing, 0); enemy.MobileUnit.ChangeEnemyState(MobileStates.Idle); body.SimpleMove(Vector3.zero); }
            if ((check -= Time.deltaTime) > 0) return;
            check = 0.25f;
            foreach (var pair in counts)
                if (pair.Key == null || !pair.Key.gameObject.activeInHierarchy || pair.Key.Items.Count < pair.Value) { Rouse("looted"); return; }
        }
        public void Rouse(string why)
        {
            if (Roused) return;
            Roused = true; RousedBy = why;
            var player = GameManager.Instance.PlayerEntityBehaviour;
            motor.enabled = true; motor.MakeEnemyHostileToAttacker(player);
            senses.Target = player; senses.SecondaryTarget = player;
            senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = player.transform.position;
            motor.GiveUpTimer = 200;
            DaggerfallUI.AddHUDText(why == "looted" ? "Bodius Copper-Beard roars: \"Thief! That is MY gold!\"" : why == "freed" ? "Bodius Copper-Beard roars: \"Those are MY slaves! Kill the thief!\"" : "Bodius Copper-Beard roars: \"You will die for that!\"");
        }
        // A word from him while he is calm.
        public void Activate(RaycastHit hit)
        {
            if (Roused || GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Steal) return;
            if (FortMainQuest.TryBodius()) return;   // 0.22.0: the main quest's parley
            DaggerfallUI.AddHUDText("Bodius Copper-Beard eyes you: \"Look all you like, stranger. Touch nothing in my hall.\"");
        }
    }
}
