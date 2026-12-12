using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Guilds;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.21.0 (owner, 2026-11-17): a Marshal in every palace - the building palaces, and inside the castles of Daggerfall, Wayrest
    // and Sentinel (their palace doors lead into the castle). He wears his region's colours (FortSoldierRegistry.MarshalFor) and
    // stands his post facing the way in. Talk to him, or ask for work: 0.21.1 his fort quest, "Break the warband" (FortQuests.cs).
    // He is friendly but fights back: attacking him is assault (killing him murder), every soldier in the palace turns on the
    // player, and DFU's own MakeEnemiesHostile (on hitting any passive enemy) sets the castles' guards on him too. A slain Marshal
    // stays dead (FortSave.DeadMarshals). Not saved as an actor: he is placed again on each visit. Not in Orsinium.
    public partial class TownSoldiers
    {
        public const string MarshalNoWork = "\"Every warband I know of has been broken. Come back to me later.\"";
        static string MarshalKey(DFLocation location, int buildingKey) { return location.MapTableData.MapId + ":" + buildingKey; }

        void ManMarshal(DFLocation location, bool castle, int buildingKey, Transform parent, List<Vector3> spots, Vector3 player)
        {
            var dead = FortMod.Instance.Data.DeadMarshals;
            string key = MarshalKey(location, buildingKey);
            if ((dead != null && dead.Contains(key)) || spots.Count == 0) return;
            int kind = FortSoldierRegistry.MarshalFor(location.RegionName);
            Vector3 at = spots[0]; spots.RemoveAt(0);
            var soldier = Spawn(kind, at, parent);
            if (soldier == null) return;
            soldier.Posted = true;
            Vector3 look = player - at; look.y = 0;
            soldier.PostYaw = look.sqrMagnitude > 0.01f ? Quaternion.LookRotation(look).eulerAngles.y : 0;
            Marshal = soldier;

            // Talkable like the fort nobles: the region's court faction, a palace knight's talk portrait.
            var factions = GameManager.Instance.PlayerEntity.FactionData;
            var court = factions.FindFactions((int)FactionFile.FactionTypes.Courts, (int)FactionFile.SocialGroups.Nobility,
                (int)FactionFile.GuildGroups.Region, location.RegionIndex).FirstOrDefault();
            if (court.id == 0) factions.GetRegionFaction(location.RegionIndex, out court);
            var data = new GameObject("Marshal data"); data.transform.SetParent(soldier.transform, false);
            var npc = data.AddComponent<StaticNPC>();
            int id = location.MapTableData.MapId;
            npc.SetLayoutData(new DFBlock.RmbBlockFlatObjectRecord
            {
                XPos = 970000 + (buildingKey & 0xffff) % 10000, YPos = 77, ZPos = id,
                TextureArchive = 183, TextureRecord = 4, FactionID = (short)court.id, Flags = 0,
                Position = 9000000000L + id * 100000L + (buildingKey & 0xffff)
            }, id, location.LocationIndex);
            var noble = soldier.gameObject.AddComponent<FortNoble>();
            noble.Npc = npc; noble.Soldier = soldier; noble.NoWork = MarshalNoWork; noble.Marshal = true;
            noble.Title = location.RegionName + " Marshal";   // owner (1.0.2): "Daggerfall Marshal"
            soldier.gameObject.AddComponent<MarshalWatch>().Key = key;
            Debug.Log("[Forts] Marshal: " + kind + " in " + (castle ? "the castle" : "the palace") + " of " + location.Name + " (" + location.RegionName + ")");
        }
    }

    // Attacking the Marshal is a crime and calls the palace down on the player; his death is remembered.
    public class MarshalWatch : MonoBehaviour
    {
        public string Key;
        // 1.0.7: the Bounty Warden (FortBounty.cs) uses this watch too: his own assault line and a Fighters Guild loss on his death.
        public string AssaultText = "You have attacked the Marshal! The palace guard is upon you.";
        public int GuildLoss;
        FortSoldier soldier; DaggerfallEntityBehaviour body; bool assaulted, dead;
        public bool Assaulted { get { return assaulted; } }
        void Start() { soldier = GetComponent<FortSoldier>(); body = GetComponent<DaggerfallEntityBehaviour>(); }
        void Update()
        {
            if (soldier == null || body == null) return;
            if (!assaulted && soldier.Hostile && body.Entity.Team != MobileTeams.PlayerAlly) Assault();
            if (body.Entity.CurrentHealth <= 0) Died();
        }
        void OnDisable() { if (body != null && body.Entity != null && body.Entity.CurrentHealth <= 0) Died(); }
        void Assault()
        {
            assaulted = true;
            var gm = GameManager.Instance; var player = gm.PlayerEntityBehaviour;
            if (gm.PlayerEntity.CrimeCommitted != PlayerEntity.Crimes.Murder) gm.PlayerEntity.CrimeCommitted = PlayerEntity.Crimes.Assault;
            DaggerfallUI.AddHUDText(AssaultText);
            // Every soldier in this palace or castle, not only those within the usual 25 m.
            foreach (var other in transform.parent.GetComponentsInChildren<FortSoldier>())
                if (other != soldier && !other.Peaceful && other.isActiveAndEnabled) other.DefendAgainst(player);
            gm.MakeEnemiesHostile();   // the castle guards (DFU already does this for the first blow on a passive enemy)
        }
        void Died()
        {
            if (dead) return;
            dead = true;
            GameManager.Instance.PlayerEntity.CrimeCommitted = PlayerEntity.Crimes.Murder;
            if (GuildLoss > 0)
            {
                GameManager.Instance.PlayerEntity.FactionData.ChangeReputation(FightersGuild.FactionId, -GuildLoss);
                DaggerfallUI.AddHUDText("The Fighters Guild will not forget the death of its Bounty Warden.", 5);
            }
            var save = FortMod.Instance.Data;
            if (save.DeadMarshals == null) save.DeadMarshals = new List<string>();
            if (!save.DeadMarshals.Contains(Key)) save.DeadMarshals.Add(Key);
        }
    }
}
