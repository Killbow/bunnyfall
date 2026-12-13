using System.Collections;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "townsoldiers" mode (0.21.0): street soldiers of the region in Dwynnen (High Rock crest variant), Sentinel (Hammerfell
    // colours) and Daggerfall, that they walk, and the watch inside palaces and guild halls; also checks every regional kind
    // has both sprite sets (HD and vanilla resolution, Soldiers / Sprites).
    public static partial class FortSelfTest
    {
        static bool townSoldierMode;
        // Mod sprite archives are loose textures in the bundle (no TEXTURE.xxx file for DFU's own reader).
        static bool Imported(int archive) { Texture2D t; return DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(archive, 0, 0, out t) && t != null; }
        static IEnumerator ExerciseTownSoldiers(FortMod host)
        {
            var gm = GameManager.Instance; var enter = typeof(PlayerActivate).GetMethod("TransitionInterior", BindingFlags.Instance | BindingFlags.NonPublic);
            foreach (int id in Enumerable.Range(FortSoldierRegistry.FirstHighRockId, FortSoldierRegistry.HighRockRegions.Length)
                .Concat(Enumerable.Range(FortSoldierRegistry.FirstHammerfellId, FortSoldierRegistry.HammerfellRegions.Length))
                .Concat(Enumerable.Range(FortSoldierRegistry.FirstMarshalId, FortSoldierRegistry.LastMarshalId - FortSoldierRegistry.FirstMarshalId + 1)))
            {
                bool vanilla = FortSoldierRegistry.Vanilla; int a = FortSoldierRegistry.ArchiveOf(id);
                FortSoldierRegistry.SetSprites(!vanilla); int b = FortSoldierRegistry.ArchiveOf(id); FortSoldierRegistry.SetSprites(vanilla);
                Check(System.Math.Abs(a - b) == 2 && Imported(a) && Imported(b),
                    "town: " + FortSoldierRegistry.NameOf(id) + " (" + id + ") has HD and vanilla sprites (" + System.Math.Min(a, b) + ", " + System.Math.Max(a, b) + ")");
            }
            foreach (var city in new[] { new[] { "Dwynnen", "Dwynnen" }, new[] { "Sentinel", "Sentinel" }, new[] { "Daggerfall", "Daggerfall" } })
            {
                DFLocation location;
                if (!DaggerfallUnity.Instance.ContentReader.GetLocation(city[0], city[1], out location)) { Check(false, "town: " + city[1] + " found"); continue; }
                var hdr = location.Exterior.RecordElement.Header; gm.PlayerEnterExit.RespawnPlayer(hdr.X, hdr.Y, false, true); yield return Wait(host); Run();
                var noon = DaggerfallUnity.Instance.WorldTime.Now; noon.Hour = 12;
                var ts = TownSoldiers.Instance;
                for (int i = 0; i < 20 && ts.Street.Count == 0; i++) yield return new WaitForSecondsRealtime(0.5f);
                int kind = FortSoldierRegistry.ForRegion(location.RegionName), expected = TownSoldiers.StreetCount(location);
                var regional = ts.Street.Where(s => s != null && s.Kind == kind).ToList();
                var guild = ts.Street.Where(s => s != null && (s.Kind == FortSoldierRegistry.MagesId || s.Kind == FortSoldierRegistry.FightersId)).ToList();
                var archers = ts.Street.Where(s => s != null && FortSoldierRegistry.IsArcher(s.Kind)).ToList();   // 1.0.7 (owner): none on the streets
                Check(regional.Count >= expected - 1 && archers.Count == 0 && guild.Count <= 2 && regional.Count + guild.Count == ts.Street.Count,
                    "town: " + location.Name + " has " + regional.Count + " " + FortSoldierRegistry.NameOf(kind) + "s and " + archers.Count + " archers on its streets (" + expected + " planned) and " + guild.Count + " guild soldiers");
                Check(FortSoldierRegistry.ArcherFor(kind) >= FortSoldierRegistry.FirstRegionalArcherId, "town: " + location.Name + "'s archers wear their region's colours (" + FortSoldierRegistry.NameOf(FortSoldierRegistry.ArcherFor(kind)) + ")");
                if (city[0] == "Dwynnen") Check(kind == FortSoldierRegistry.FirstHighRockId, "town: Dwynnen fields its own (raven crest) soldier");
                if (city[0] == "Sentinel") Check(FortSoldierRegistry.IsRedguard(kind) && kind != FortSoldierRegistry.RedguardId, "town: Sentinel fields Redguards in its own colours");
                bool ai = gm.DisableAI; gm.DisableAI = false;
                var start = regional.Select(s => s.transform.position).ToList();
                yield return new WaitForSecondsRealtime(8);
                int walked = regional.Where((s, i) => s != null && Vector3.Distance(s.transform.position, start[i]) > 1).Count();
                Check(walked * 2 >= regional.Count, "town: " + walked + " of " + regional.Count + " street soldiers walk about in " + location.Name);
                Check(regional.All(s => s == null || !s.Hostile), "town: the street soldiers leave a peaceful player alone");
                var first = regional.FirstOrDefault(s => s != null);
                if (first != null)
                {
                    Vector3 p = first.transform.position, back = p - first.transform.forward * 5 + first.transform.right * 1.5f;
                    FortMod.Warp(new Vector3(back.x, p.y - 0.9f, back.z), Mathf.Atan2(p.x - back.x, p.z - back.z) * Mathf.Rad2Deg);
                    first.enabled = false; yield return new WaitForSecondsRealtime(0.8f); yield return new WaitForEndOfFrame(); Shot("town-soldier-" + city[0].ToLower()); first.enabled = true;
                }
                gm.DisableAI = ai;
                // Inside: the first palace and guild halls the city has.
                var dir = gm.StreamingWorld.GetCurrentBuildingDirectory();
                var doors = gm.StreamingWorld.CurrentPlayerLocationObject.GetComponentsInChildren<DaggerfallStaticDoors>();
                foreach (var want in new[] { "palace", "mages", "fighters" })
                {
                    DaggerfallStaticDoors owner = null; StaticDoor door = new StaticDoor(); bool found = false;
                    // A capital's palace door leads into its castle (a dungeon entrance).
                    if (want == "palace")
                        foreach (var d in doors) { foreach (var sd in d.Doors) if (sd.doorType == DoorTypes.DungeonEntrance) { owner = d; door = sd; found = true; break; } if (found) break; }
                    if (!found)
                    foreach (var d in doors)
                    {
                        foreach (var sd in d.Doors)
                        {
                            BuildingSummary s; if (dir == null || !dir.GetBuildingSummary(sd.buildingKey, out s)) continue;
                            bool match = want == "palace" ? s.BuildingType == DFLocation.BuildingTypes.Palace :
                                s.BuildingType == DFLocation.BuildingTypes.GuildHall && s.FactionId == (want == "mages" ? MagesGuild.FactionId : FightersGuild.FactionId);
                            if (match) { owner = d; door = sd; found = true; break; }
                        }
                        if (found) break;
                    }
                    if (!found) { Debug.Log("[Forts] town: " + location.Name + " has no " + want); continue; }
                    bool castle = door.doorType == DoorTypes.DungeonEntrance;
                    if (castle) gm.PlayerEnterExit.TransitionDungeonInterior(owner.transform, door, gm.PlayerGPS.CurrentLocation, false);
                    else { gm.PlayerGPS.DiscoverBuilding(door.buildingKey); enter.Invoke(gm.PlayerActivate, new object[] { owner.transform, door, false }); }
                    yield return Wait(host); Run();
                    for (int i = 0; i < 6 && ts.Inside.Count == 0; i++) yield return new WaitForSecondsRealtime(0.5f);
                    int inKind = want == "palace" ? kind : want == "mages" ? FortSoldierRegistry.MagesId : FortSoldierRegistry.FightersId;
                    var inside = ts.Inside.Where(s => s != null).ToList();
                    bool ok = want == "palace" ? inside.Count >= 1 && inside.Count <= 3 : inside.Count <= 2;
                    Check((castle ? gm.PlayerEnterExit.IsPlayerInsideDungeonCastle : gm.PlayerEnterExit.IsPlayerInsideBuilding) && ok && inside.All(s => s.Kind == inKind),
                        "town: " + location.Name + " " + want + (castle ? " (castle)" : "") + " holds " + inside.Count + " " + FortSoldierRegistry.NameOf(inKind) + "s");
                    if (want == "palace")
                    {
                        var marshal = ts.Marshal; var noble = marshal == null ? null : marshal.GetComponent<FortNoble>();
                        int mk = FortSoldierRegistry.MarshalFor(location.RegionName);
                        Check(marshal != null && marshal.Kind == mk && noble != null && noble.NoWork != null && noble.Npc != null && marshal.Posted && !marshal.Hostile,
                            "marshal: " + location.Name + " " + (castle ? "castle" : "palace") + " has its Marshal (" + mk + "), talkable, at his post");
                        if (marshal != null)
                        {
                            Vector3 p = marshal.transform.position, eye = p + marshal.transform.forward * 3;
                            FortMod.Warp(new Vector3(eye.x, p.y - 0.9f, eye.z), Mathf.Atan2(p.x - eye.x, p.z - eye.z) * Mathf.Rad2Deg);
                            yield return new WaitForSecondsRealtime(0.6f); yield return new WaitForEndOfFrame(); Shot("marshal-" + city[0].ToLower());
                        }
                        if (marshal != null && city[0] == "Daggerfall")
                        {
                            // Attacking him: a crime, the palace soldiers and the castle's own guards turn on the player; his death is kept.
                            var pe = gm.PlayerEntity; var before = pe.CrimeCommitted;
                            marshal.GetComponent<DaggerfallEntityBehaviour>().Entity.DecreaseHealth(1);
                            marshal.GetComponent<EnemyMotor>().MakeEnemyHostileToAttacker(gm.PlayerEntityBehaviour); gm.MakeEnemiesHostile();
                            yield return new WaitForSecondsRealtime(1.5f);
                            var watch = marshal.GetComponent<MarshalWatch>();
                            var guards = gm.PlayerEnterExit.Dungeon != null ? gm.PlayerEnterExit.Dungeon.GetComponentsInChildren<EnemyMotor>().Where(m => m.GetComponent<FortSoldier>() == null).ToList() : new System.Collections.Generic.List<EnemyMotor>();
                            Check(watch != null && watch.Assaulted && pe.CrimeCommitted == DaggerfallWorkshop.Game.Entity.PlayerEntity.Crimes.Assault && inside.All(s => s == null || s.Hostile),
                                "marshal: attacking him is assault and the palace soldiers turn on the player (" + inside.Count(s => s != null && s.Hostile) + " of " + inside.Count + ")");
                            Check(guards.All(m => m.IsHostile), "marshal: the castle's own " + guards.Count + " guards turn hostile too");
                            marshal.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth = 0;
                            yield return new WaitForSecondsRealtime(2);
                            var dead = host.Data.DeadMarshals;
                            Check(dead != null && dead.Any(k => k.StartsWith(location.MapTableData.MapId + ":")) && pe.CrimeCommitted == DaggerfallWorkshop.Game.Entity.PlayerEntity.Crimes.Murder,
                                "marshal: killing him is murder and he stays dead (" + (dead == null ? 0 : dead.Count) + " recorded)");
                            pe.CrimeCommitted = before;
                        }
                    }
                    if (inside.Count > 0)
                    {
                        var s0 = inside[0]; Vector3 p = s0.transform.position, eye = p - s0.transform.forward * 3;
                        FortMod.Warp(new Vector3(eye.x, p.y - 0.9f, eye.z), Mathf.Atan2(p.x - eye.x, p.z - eye.z) * Mathf.Rad2Deg);
                        yield return new WaitForSecondsRealtime(0.6f); yield return new WaitForEndOfFrame(); Shot("town-soldier-" + city[0].ToLower() + "-" + want);
                    }
                    if (castle) gm.PlayerEnterExit.TransitionDungeonExterior(); else gm.PlayerEnterExit.TransitionExterior();
                    yield return Wait(host); Run();
                    Check(ts.Inside.All(s => s == null), "town: the " + want + " watch is cleared on leaving");
                }
            }
            // 1.0.7 Bounty Warden (FortBounty.cs): four looks with both sprite sets, melee only; he pays 90-250 gold for a fort lord's head
            // no quest is waiting for, never for a quest foe's head.
            for (int id = FortSoldierRegistry.FirstBountyWardenId; id < FortSoldierRegistry.FirstBountyWardenId + FortSoldierRegistry.BountyWardenLooks; id++)
            {
                int missing = 0; bool vanilla0 = FortSoldierRegistry.Vanilla;
                foreach (bool vanilla in new[] { false, true })
                {
                    FortSoldierRegistry.SetSprites(vanilla); int arch = FortSoldierRegistry.ArchiveOf(id); Texture2D tex;
                    foreach (int record in new[] { 0, 5, 10, 15 })
                        if (!DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(arch, record, 0, out tex)) missing++;
                    if (!Imported(arch + 1)) missing++;
                }
                FortSoldierRegistry.SetSprites(vanilla0);
                var def = FortSoldierRegistry.Register(id);
                Check(missing == 0 && !def.HasRangedAttack1 && !def.CastsMagic && def.Team == MobileTeams.CityWatch && FortSoldierRegistry.NameOf(id) == "Bounty Warden",
                    "bounty: Bounty Warden look " + (id - FortSoldierRegistry.FirstBountyWardenId + 1) + " (" + id + ") has HD and vanilla sprites and fights in melee (missing " + missing + ")");
            }
            {
                var pc = gm.PlayerEntity; int gold0 = pc.GoldPieces;
                var lordHead = FortHeads.Make("Test Brigand", false, 62010); var questHead = FortHeads.Make("Test Outlaw", false, 0);
                pc.Items.AddItem(lordHead); pc.Items.AddItem(questHead);
                var heads = FortBountyWarden.Collectable(); int price = FortBountyWarden.Price(lordHead);
                bool collectable = heads.Contains(lordHead) && !heads.Contains(questHead);
                int paid = FortBountyWarden.Pay(heads.Where(h => h == lordHead).ToList());
                Check(collectable && price >= 90 && price <= 313 && paid == price && pc.GoldPieces == gold0 + price && !pc.Items.Contains(lordHead) && pc.Items.Contains(questHead),
                    "bounty: the warden pays " + paid + " gold for a fort lord's head (120-250, x0.75-1.25 by Mercantile) and leaves a quest foe's head alone");
                pc.Items.RemoveItem(questHead); pc.GoldPieces = gold0;
            }
            // 1.0.6 archers: both sprite sets (walk, stab, hurt, idle, the bow shot 20-24, corpse), the bow-and-dagger definition, then
            // live: a hostile archer shoots from range and stabs up close.
            foreach (int id in FortSoldierRegistry.Kinds.Where(FortSoldierRegistry.IsArcher).ToList())   // 1.0.7: base + 32 regional archers
            {
                int missing = 0; bool vanilla0 = FortSoldierRegistry.Vanilla;
                foreach (bool vanilla in new[] { false, true })
                {
                    FortSoldierRegistry.SetSprites(vanilla); int arch = FortSoldierRegistry.ArchiveOf(id); Texture2D tex;
                    foreach (int record in new[] { 0, 5, 10, 15, 20, 24 })
                        if (!DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement.TryImportTexture(arch, record, 0, out tex)) missing++;
                    if (!Imported(arch + 1)) missing++;
                }
                FortSoldierRegistry.SetSprites(vanilla0);
                var def = FortSoldierRegistry.Register(id);
                Check(missing == 0 && def.HasRangedAttack1 && !def.CastsMagic && def.Team == MobileTeams.CityWatch && def.RangedAttackAnimFrames.Contains(-1) &&
                    DaggerfallEntity.GetCustomCareerTemplate(id) != null,
                    "archer: " + FortSoldierRegistry.NameOf(id) + " (" + id + ") has HD and vanilla sprites with the bow records, a bow shot and the city watch's side (missing " + missing + ")");
            }
            {
                bool god = gm.PlayerEntity.GodMode, ai = gm.DisableAI; gm.PlayerEntity.GodMode = true; gm.DisableAI = false;
                var player = gm.PlayerObject.transform;
                // A spot 14 m off in plain sight of the player (the street ahead can be a wall), on the ground.
                Vector3 far = player.position + player.forward * 14f;
                for (int a = 0; a < 16; a++)
                {
                    Vector3 dir = Quaternion.Euler(0, a * 22.5f, 0) * player.forward, at = player.position + dir * 14f; RaycastHit ground;
                    if (Physics.Raycast(player.position + Vector3.up * 0.5f, dir, 14.5f, ~0, QueryTriggerInteraction.Ignore)) continue;
                    if (!Physics.Raycast(at + Vector3.up * 3, Vector3.down, out ground, 8, ~0, QueryTriggerInteraction.Ignore)) continue;
                    far = ground.point + Vector3.up; player.rotation = Quaternion.LookRotation(new Vector3(dir.x, 0, dir.z)); break;
                }
                var go = DaggerfallWorkshop.Utility.GameObjectHelper.CreateEnemy("archer test", (MobileTypes)FortSoldierRegistry.HighRockArcherId, far, MobileGender.Male, null, MobileReactions.Hostile);
                var unit = go.GetComponent<DaggerfallEnemy>().MobileUnit; bool shot = false, missile = false, stab = false;
                for (float t = 0; t < 15 && !(shot && missile); t += 0.1f)
                {
                    yield return new WaitForSecondsRealtime(0.1f);
                    shot |= unit.EnemyState == MobileStates.RangedAttack1;
                    missile |= Object.FindObjectsOfType<DaggerfallMissile>().Length > 0;
                }
                Check(shot && missile, "archer: a hostile High Rock archer 14 m away draws its bow and looses an arrow (shot " + shot + ", arrow " + missile + ")");
                go.transform.position = player.position + player.forward * 1.6f;
                for (float t = 0; t < 10 && !stab; t += 0.1f) { yield return new WaitForSecondsRealtime(0.1f); stab |= unit.EnemyState == MobileStates.PrimaryAttack; }
                Check(stab, "archer: up close it stabs with its dagger");
                Object.Destroy(go); gm.PlayerEntity.GodMode = god; gm.DisableAI = ai;
            }
            // The setting: switched off, the streets empty.
            TownSoldiers.Enabled = false; yield return new WaitForSecondsRealtime(2.5f);
            Check(TownSoldiers.Instance.Street.Count == 0, "town: Town Soldiers / Enabled off clears the street soldiers");
            TownSoldiers.Enabled = true;
        }
    }
}
