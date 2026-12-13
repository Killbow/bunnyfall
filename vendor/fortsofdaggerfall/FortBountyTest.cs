using System.Collections;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortbounty" mode (1.0.7 owner playtest): the Bounty Warden stands in every Fighters Guild hall visited, not only the first -
    // Daggerfall, then a fort trip, then Wayrest and Daggerfall again (the owner met her once and never after).
    public static partial class FortSelfTest
    {
        static bool bountyMode;
        // 1.0.9d (user report): with Language Skills Overhaul, a click on the warden gives Forts' answer, not LSO's questions; a plain
        // soldier still gets LSO's. The key press is FortLso.Mark; the release is injected (seen by every script the next frame).
        // The unattended test drives InputManager, so the release is set by hand and LSO's own Update (then Forts' LateUpdate) run on it.
        static IEnumerator Release()
        {
            var flags = BindingFlags.Instance | BindingFlags.NonPublic;
            var previous = (System.Collections.Generic.List<InputManager.Actions>)typeof(InputManager).GetField("previousActions", flags).GetValue(InputManager.Instance);
            var current = (System.Collections.Generic.List<InputManager.Actions>)typeof(InputManager).GetField("currentActions", flags).GetValue(InputManager.Instance);
            var lso = Object.FindObjectsOfType<MonoBehaviour>().FirstOrDefault(m => m.GetType().Name == "LanguageSkillsOverhaulMod");
            var keepPrevious = previous.ToList(); var keepCurrent = current.ToList();
            current.Clear(); previous.Clear(); previous.Add(InputManager.Actions.ActivateCenterObject);
            try
            {
                if (lso != null) lso.GetType().GetMethod("Update", flags).Invoke(lso, null);
                typeof(FortLso).GetMethod("LateUpdate", flags).Invoke(FortLso.Instance, null);
            }
            finally { previous.Clear(); previous.AddRange(keepPrevious); current.Clear(); current.AddRange(keepCurrent); }
            Debug.Log("[Forts] lso: release handled by " + (lso == null ? "no LSO" : lso.name));
            yield return null;
        }
        static bool LsoPicker()
        {
            var stack = typeof(DaggerfallWorkshop.Game.UserInterface.UserInterfaceManager).GetField("windows", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(DaggerfallUI.UIManager)
                as System.Collections.Generic.Stack<DaggerfallWorkshop.Game.UserInterface.IUserInterfaceWindow>;
            var picked = typeof(DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallListPickerWindow).GetField("OnItemPicked", BindingFlags.Instance | BindingFlags.NonPublic);
            return stack != null && stack.OfType<DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallListPickerWindow>().Any(w =>
            {
                var d = picked.GetValue(w) as System.Delegate;
                return d != null && d.GetInvocationList().Any(h => h.Method.DeclaringType != null && h.Method.DeclaringType.FullName.Contains("LanguageSkillsOverhaul"));
            });
        }
        static IEnumerator LsoClick(GameObject target, bool mark, System.Action<bool, bool> seen)
        {
            var gm = GameManager.Instance; DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false);
            gm.PlayerActivate.ChangeInteractionMode(PlayerActivateModes.Talk, false);
            Vector3 at = target.transform.position;   // from where the player stands (the hall door: the warden is in sight)
            yield return new WaitForSecondsRealtime(0.5f);
            var shape = target.GetComponent<Collider>(); Vector3 aim = shape != null ? shape.bounds.center : at;
            var look = Quaternion.LookRotation(aim - gm.MainCamera.transform.position).eulerAngles;
            gm.PlayerMouseLook.SetFacing(look.y, look.x > 180 ? look.x - 360 : look.x);   // eulerAngles wraps an upward pitch to ~350
            gm.PlayerObject.transform.rotation = Quaternion.Euler(0, look.y, 0); gm.MainCamera.transform.localRotation = Quaternion.Euler(look.x, 0, 0);   // mouse look may be off in tests
            yield return new WaitForSecondsRealtime(0.5f);
            RaycastHit hit; var eye = gm.MainCamera.transform;
            Debug.Log("[Forts] lso: aim off by " + Vector3.Angle(eye.forward, aim - eye.position).ToString("0") + " deg; mouse look " + gm.PlayerMouseLook.enabled);
            Debug.Log("[Forts] lso: aiming at " + target.name + ", the ray hits " + (Physics.Raycast(new Ray(eye.position, eye.forward), out hit, 76.8f) ? hit.transform.name + " at " + hit.distance.ToString("0.0") + " m" : "nothing"));
            bool marked = FortLso.Instance.Mark();
            yield return Release();
            yield return new WaitForSecondsRealtime(1.5f);
            seen(mark ? marked : !marked, LsoPicker());
            DaggerfallUI.Instance.PopToHUD(); gm.PauseGame(false); yield return new WaitForSecondsRealtime(0.5f);
        }
        static IEnumerator LsoCheck(GameObject warden)
        {
            bool aimed = false, lso = false;
            yield return LsoClick(warden, true, (a, l) => { aimed = a; lso = l; });
            Check(aimed && !lso, "lso: talking to the Bounty Warden with Language Skills Overhaul gives no LSO questions (aimed " + aimed + ")");
            FortSoldierRegistry.Register(FortSoldierRegistry.Id);
            var player = GameManager.Instance.PlayerObject.transform; Vector3 ahead = warden.transform.position - player.position; ahead.y = 0;
            Vector3 feet = player.position + Vector3.down * (GameManager.Instance.PlayerController.height / 2);
            var soldier = GameObjectHelper.CreateEnemy("Test soldier", (MobileTypes)FortSoldierRegistry.Id, feet + ahead.normalized * 1.8f + Vector3.up, MobileGender.Male,
                warden.transform.parent, MobileReactions.Passive);
            soldier.transform.position = feet + ahead.normalized * 1.8f + Vector3.up;   // CreateEnemy takes a local position
            yield return new WaitForSecondsRealtime(0.5f);
            yield return LsoClick(soldier, false, (a, l) => { aimed = a; lso = l; });
            bool handled = soldier.GetComponents<MonoBehaviour>().Any(c => c != null && c.GetType().Name == "ConversationHistory");
            Check(aimed && handled, "lso: LSO still handles a plain soldier (its list box " + (lso ? "opened" : "did not open") + ")");
            Object.Destroy(soldier);
        }

        static IEnumerator ExerciseBountyHalls(FortMod host)
        {
            var gm = GameManager.Instance; var enter = typeof(PlayerActivate).GetMethod("TransitionInterior", BindingFlags.Instance | BindingFlags.NonPublic);
            // Owner's route: kill a bandit leader, take his head off the corpse, then look for a warden.
            FortHeadItem head = null;
            for (int id = FortMod.LocationId; id <= 62090 && head == null; id++)
            {
                DFLocation fortLocation;
                if (!host.Find(out fortLocation, id) || !fortLocation.HasDungeon || !host.Travel(id).StartsWith("Travelling to")) continue;
                yield return Wait(host);
                var fort = host.GetLevel(id); if (fort == null || fort.Leader == null || fort.LeaderLook.Style == LeaderStyle.Warchief) continue;
                Vector3 at = fort.Leader.transform.position;
                fort.Leader.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0);
                yield return new WaitForSecondsRealtime(1.5f);
                var corpse = Object.FindObjectsOfType<DaggerfallLoot>().Where(l => (l.transform.position - at).sqrMagnitude < 16).OrderBy(l => (l.transform.position - at).sqrMagnitude).FirstOrDefault();
                for (int i = 0; corpse != null && i < corpse.Items.Count && head == null; i++) head = corpse.Items.GetItem(i) as FortHeadItem;
                Check(head != null, "bounty: " + fortLocation.Name + "'s bandit leader leaves his head on his corpse");
                if (head != null) gm.PlayerEntity.Items.Transfer(head, corpse.Items);
                if (head != null)
                {
                    // 1.0.9e: icon archive 9888 (was 510); 1.2.0: 42000. A sack saved with 510 must draw the same icon
                    var image = DaggerfallUnity.Instance.ItemHelper.GetInventoryImage(head);
                    var old = new DaggerfallWorkshop.Game.Items.ItemCollection(); var data = head.GetSaveData();
                    data.playerTextureArchive = data.worldTextureArchive = 510; old.DeserializeItems(new[] { data });
                    var oldHead = old.GetItem(0) as FortHeadItem;
                    Check(head.InventoryTextureArchive == FortHeads.Archive && image.texture != null && image.width > 0 && image.filename == "TEXTURE." + FortHeads.Archive &&
                        oldHead != null && DaggerfallUnity.Instance.ItemHelper.GetInventoryImage(oldHead).texture == image.texture,
                        "bounty: the head sack draws its icon from archive " + FortHeads.Archive + ", also when saved with 510 (" + image.width + "x" + image.height + ")");
                }
            }
            int gold0 = gm.PlayerEntity.GoldPieces; bool lsoChecked = false;
            if (!FortLso.Loaded) Debug.Log("[Forts] bounty: Language Skills Overhaul is not installed; its check is skipped");
            foreach (var city in new[] { new[] { "Daggerfall", "Daggerfall" }, new[] { "fort", "nizwar" }, new[] { "Wayrest", "Wayrest" }, new[] { "fort", "abhar" }, new[] { "Daggerfall", "Daggerfall" }, new[] { "fortguild", "qorad" } })
            {
                if (city[0] == "fort") { host.TravelCommand(new[] { city[1] }); yield return Wait(host); Run(); yield return new WaitForSecondsRealtime(3); continue; }
                if (city[0] == "fortguild") { host.TravelCommand(new[] { city[1] }); yield return Wait(host); Run(); }   // 1.0.8: a fort town's own guild
                else
                {
                    DFLocation location;
                    if (!DaggerfallUnity.Instance.ContentReader.GetLocation(city[0], city[1], out location)) { Check(false, "bounty: " + city[1] + " found"); continue; }
                    var hdr = location.Exterior.RecordElement.Header; gm.PlayerEnterExit.RespawnPlayer(hdr.X, hdr.Y, false, true); yield return Wait(host); Run();
                }
                yield return new WaitForSecondsRealtime(2);
                var dir = gm.StreamingWorld.GetCurrentBuildingDirectory(); bool found = false;
                foreach (var d in gm.StreamingWorld.CurrentPlayerLocationObject.GetComponentsInChildren<DaggerfallStaticDoors>())
                {
                    foreach (var sd in d.Doors)
                    {
                        BuildingSummary s; if (dir == null || !dir.GetBuildingSummary(sd.buildingKey, out s)) continue;
                        if (s.FactionId != FightersGuild.FactionId) continue;   // a fort town's guild may be typed a Temple
                        gm.PlayerGPS.DiscoverBuilding(sd.buildingKey); enter.Invoke(gm.PlayerActivate, new object[] { d.transform, sd, false }); found = true; break;
                    }
                    if (found) break;
                }
                if (!found) { Check(false, "bounty: " + city[1] + " has a Fighters Guild"); continue; }
                yield return Wait(host); Run();
                for (int i = 0; i < 8 && TownSoldiers.Instance.BountyWarden == null; i++) yield return new WaitForSecondsRealtime(0.5f);
                Check(TownSoldiers.Instance.BountyWarden != null, "bounty: the Fighters Guild of " + city[1] + " has its Bounty Warden");
                var warden = TownSoldiers.Instance.BountyWarden; RaycastHit sight;
                bool inSight = warden != null && (!Physics.Linecast(gm.MainCamera.transform.position, warden.transform.position + Vector3.up * 0.4f, out sight, ~0, QueryTriggerInteraction.Ignore) ||
                    sight.transform.IsChildOf(warden.transform));
                Check(inSight, "bounty: the " + city[1] + " warden is in sight from the door");
                Check(TownSoldiers.LastSpotCount >= 6, "bounty: the hall offers standing room to spare (" + TownSoldiers.LastSpotCount + " spots)");
                if (warden != null && city[1] == "Daggerfall" && FortLso.Loaded && !lsoChecked) { lsoChecked = true; yield return LsoCheck(warden.gameObject); }
                if (head != null && TownSoldiers.Instance.BountyWarden != null && city[1] == "Wayrest")
                {
                    var heads = FortBountyWarden.Collectable(); int price = FortBountyWarden.Price(head);
                    int paid = heads.Contains(head) ? FortBountyWarden.Pay(heads) : 0;
                    Check(paid >= price && price > 0 && gm.PlayerEntity.GoldPieces == gold0 + paid && !gm.PlayerEntity.Items.Contains(head),
                        "bounty: the Wayrest warden takes " + head.ItemName + " for " + paid + " gold");
                }
                gm.PlayerEnterExit.TransitionExterior(); yield return Wait(host); Run();
            }
        }
    }
}
