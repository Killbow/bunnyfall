using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DungeonSystems;

namespace DungeonSystemsDemo
{
    // Builder's Workshop route: native walking and Activate/attacks through every 0.7.0 station, then a native checkpoint.
    public static partial class DungeonDemoSelfTest
    {
        static IEnumerator Workshop(DungeonDemoMod host, string unique, List<int> savedKeys)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var player = gm.PlayerEntity; var f = host.Level;
            var body = gm.PlayerObject.GetComponent<CharacterController>();
            System.Func<float, float, float, Vector3> P = f.WorkshopPoint;
            // The completed checkpoint leaves the player in the vestry: back through the window frame and down the aisle.
            controls.Jump = true; yield return Walk(f.Point(5.1f, 0, 10), 8);
            yield return Walk(f.Point(5.1f, 0, 13.2f)); yield return Walk(f.Point(0, 0, 13.2f)); yield return Walk(f.Point(0, 0, 2));
            yield return Walk(f.Point(-3.8f, 0, 1.4f));
            Check(Hit(f.WorkshopDoor.gameObject, Vector3.back, false) && Vector3.Distance(body.transform.position, P(0, 0, 3)) < 1.5f, "workshop: chapel door leads into the Builder's Workshop");
            yield return new WaitForSecondsRealtime(0.4f); Face(0); yield return new WaitForEndOfFrame(); Shot("06-workshop-glass");

            bool struck = Hit(f.WorkshopWindow.Pane, Vector3.forward, true); yield return new WaitForSecondsRealtime(0.3f);
            Check(struck && f.WorkshopWindow.Breakable.IsBroken, "workshop: native attack shatters the glass");
            yield return new WaitForEndOfFrame(); Shot("07-glass-shards");
            yield return Walk(P(0, 0, 10));

            var lever = f.TeethLever.gameObject;
            Check(Hit(lever, Vector3.forward, false) && f.TeethLever.Locked && f.TeethDoor.Motion.State.Value == 0, "workshop: teeth lever refuses while locked");
            yield return Walk(P(0, 0, 13)); yield return new WaitForSecondsRealtime(0.5f);
            Check(f.UnlockPlate.Used && !f.TeethLever.Locked, "workshop: walking onto the pressure plate unlocks the lever");
            yield return Walk(P(-3, 0, 16.4f));
            Check(Hit(lever, Vector3.forward, false), "workshop: unlocked lever accepts native Activate");
            yield return new WaitForSecondsRealtime(2); Face(0); yield return new WaitForEndOfFrame(); Shot("08-teeth-open");
            Check(f.TeethDoor.Motion.State.Value == 1, "workshop: teeth door opens fully");
            yield return Walk(P(0, 0, 16.5f)); yield return Walk(P(0, 0, 20));

            yield return Walk(P(4.5f, 0, 21.7f));
            foreach (var turns in new[] { new[] { 0, 3 }, new[] { 2, 2 } })
                for (int i = 0; i < turns[1]; i++) Hit(f.RuneLock.Dials[turns[0]].gameObject, Vector3.right, false);
            Check(f.RuneLock.IsSolved, "workshop: rune lock solves with GOLD RED BLUE");
            Face(90); yield return new WaitForEndOfFrame(); Shot("09-rune-lock");
            yield return new WaitForSecondsRealtime(2); yield return Walk(P(4.5f, 0, 27)); yield return Walk(P(7.6f, 0, 27)); yield return new WaitForSecondsRealtime(0.5f);
            int gold = player.GoldPieces;
            Check(f.Session.SecretsFound == 1 && Hit(f.GetComponentsInChildren<DungeonTrigger>().First(t => t.Id == "workshop-vault-gold").gameObject, Vector3.right, false) && player.GoldPieces == gold + 30,
                "workshop: vault opens, counts its secret and pays its purse");
            yield return Walk(P(4.5f, 0, 27)); yield return Walk(P(-1, 0, 25.5f));

            int[] needed = { 3, 2, 1 };
            for (int s = 0; s < 3; s++) for (int i = 0; i < needed[s]; i++) Hit(f.Wardens.Dials[s].gameObject, Vector3.left, false);
            yield return new WaitForSecondsRealtime(1.6f); Face(270); yield return new WaitForEndOfFrame(); Shot("10-wardens");
            Check(f.Wardens.IsSolved, "workshop: wardens all face west and solve");
            yield return new WaitForSecondsRealtime(3.2f);
            yield return Walk(P(-5, 0, 25.5f)); yield return Walk(P(-5, 0, 24)); yield return Walk(P(-7.5f, 0, 24)); yield return new WaitForSecondsRealtime(0.5f);
            Check(f.Session.SecretsFound == 2, "workshop: sunken slab admits the player to the niche secret");
            yield return Walk(P(-5, 0, 24)); yield return Walk(P(-5, 0, 25.5f)); yield return Walk(P(0, 0, 25.5f)); yield return Walk(P(0, 0, 33));

            int fired = 0; foreach (var dart in f.Darts) dart.Fired += p => fired++;
            player.SetHealth(player.MaxHealth); int health = player.CurrentHealth;
            yield return Walk(P(0, 0, 36)); yield return new WaitForSecondsRealtime(1.2f);
            Check(fired == 2, "workshop: tripwire fires both dart turrets");
            Debug.Log("[DungeonSystemsDemo] Dart gallery health " + health + " -> " + player.CurrentHealth);
            // A walking player usually dodges darts aimed at where they stepped on; a standing one is hit.
            health = player.CurrentHealth; foreach (var dart in f.Darts) dart.FireAtPlayer(); yield return new WaitForSecondsRealtime(1.2f);
            Debug.Log("[DungeonSystemsDemo] Standing dart health " + health + " -> " + player.CurrentHealth);
            Check(player.CurrentHealth < health, "workshop: darts hit a player standing in the gallery");
            yield return Walk(P(0, 0, 42.5f)); player.SetHealth(player.MaxHealth);

            yield return Walk(P(0, 0, 45.5f)); yield return new WaitForSecondsRealtime(2.2f);
            Check(f.RottenBridge.Collapsed && body.bounds.min.y < f.Point(0, -3, 0).y, "workshop: rotten bridge collapses under the player");
            yield return Walk(P(-3.5f, 0, 46)); yield return new WaitForSecondsRealtime(0.5f);
            Check(f.Session.SecretsFound == 3 && f.Session.SecretsTotal == 3, "workshop: pit bottom secret completes three of three");
            Face(0); yield return new WaitForEndOfFrame(); Shot("11-pit");
            yield return Walk(P(3, 0, 44.5f)); yield return Walk(P(4.75f, 0, 44.5f)); yield return Walk(P(4.75f, 0, 55.5f), 20);
            Check(body.bounds.min.y > f.Point(0, -0.5f, 0).y, "workshop: pit stair climbs back to the hall");

            int debris = 0; f.Quake.DebrisSpawned += d => debris++; player.SetHealth(player.MaxHealth);
            yield return Walk(P(0, 0, 57)); yield return Walk(P(0, 0, 62));
            Check(f.Quake.Active, "workshop: cracked threshold starts the quake");
            Face(0); yield return new WaitForSecondsRealtime(1); yield return new WaitForEndOfFrame(); Shot("12-quake");
            yield return new WaitForSecondsRealtime(4.5f);
            Check(!f.Quake.Active && debris >= 15, "workshop: quake drops debris and ends; spawned " + debris);

            player.SetHealth(player.MaxHealth - 30); health = player.CurrentHealth;
            yield return Walk(P(-2.4f, 0, 68));
            Check(Hit(f.Fountain.Trigger.gameObject, Vector3.left, false) && player.CurrentHealth == health + 15 && f.Fountain.Remaining == 4, "workshop: fountain heals fifteen and spends a drink");
            Face(270); yield return new WaitForEndOfFrame(); Shot("13-fountain");

            int key = -1; yield return Save(unique + "-workshop", k => key = k); if (key < 0) yield break; savedKeys.Add(key);
            saves.Load(key); yield return WaitForWorld(host); f = host.Level; P = f.WorkshopPoint;
            Check(f.WorkshopWindow.Breakable.IsBroken && !f.TeethLever.Locked && f.UnlockPlate.Used && f.RuneLock.IsSolved && f.VaultDoor.Motion.State.StayOpen &&
                f.Wardens.IsSolved && f.NicheSlab.Motion.State.StayOpen && f.RottenBridge.Collapsed && f.Session.SecretsFound == 3 && f.Fountain.Remaining == 4,
                "workshop: native load restores glass, lock, puzzles, doors, bridge, secrets and fountain");
            yield return Walk(P(2, 0, 70.4f));
            Check(Hit(f.GetComponentsInChildren<DungeonTrigger>().First(t => t.Id == "workshop-return").gameObject, Vector3.forward, false) &&
                Vector3.Distance(body.transform.position, f.Point(-3.8f, 0, 2)) < 1.5f, "workshop: blue door returns to the chapel");
            player.SetHealth(player.MaxHealth);
        }
    }
}
