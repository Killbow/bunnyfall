using System.Collections;
using System.Linq;
using System.Reflection;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Guilds;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility.AssetInjection;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        static IEnumerator ExerciseHammerfell(FortMod host, bool conjurersOnly)
        {
            var slugs = new[] { "azhad", "nayira", "samyad", "rashem", "dazir", "kavarad",
                "namar", "ardas", "tazrun", "qadash", "maraz", "zahrun", "hasrad",
                "izdara", "orzahd", "seyaz", "qorad", "shazir", "zarakh", "kasura", "nuhad",
                "duskhar", "kharef", "azmir", "veyzhar", "neral", "zalath" };
            var gm = GameManager.Instance;
            gm.PlayerEntity.GodMode = true; // The aerial inspection camera warps the disposable player high above each fort.
            int worldMask = ~LayerMask.GetMask("Player", "Enemies");
            int ladderCount = 0;
            for (int i = conjurersOnly ? slugs.Length - 3 : 0; i < slugs.Length; i++)
            {
                string slug = slugs[i];
                int id = 62063 + i;
                DFLocation location;
                if (!host.Find(out location, id))
                {
                    Check(false, slug + " has a unique world location");
                    continue;
                }
                yield return Visit(host, slug);
                var fort = host.GetLevel(id);
                if (fort == null)
                {
                    Check(false, slug + " streams its fort geometry");
                    continue;
                }
                var terrain = gm.StreamingWorld.GetTerrainFromPixel(fort.MapPixel.x, fort.MapPixel.y).GetComponent<DaggerfallTerrain>();
                Check(fort.MapPixel.x < 585 && (terrain.MapData.worldClimate == 224 || terrain.MapData.worldClimate == 225) &&
                    location.Climate.ClimateType == DFLocation.ClimateBaseType.Desert &&
                    fort.transform.parent.GetComponent<DaggerfallLocation>().Summary.Climate == ClimateBases.Desert,
                    slug + " streams with desert terrain and building climate west of the Dragontail Mountains");
                Check(location.HasDungeon == !fort.Plan.Town &&
                    (fort.Plan.Town ? location.Exterior.BuildingCount >= 6 : fort.CellarDoor != null && location.Dungeon.Blocks.Length >= 8),
                    slug + " has native town services or a sealed native cellar layout");
                Check(fort.Plan.DesertPlots != null && fort.Plan.DesertPlots.Length == 3 && fort.Plan.DesertPlots.All(plot =>
                    Physics.Raycast(fort.transform.TransformPoint(plot.Position) + Vector3.up * 0.65f, Vector3.down, 1.2f,
                        worldMask, QueryTriggerInteraction.Ignore)), slug + " has three grounded courtyard plots");
                if (fort.Plan.DesertRuin)
                {
                    Check(fort.Plan.Enemies.All(e => e.Type == MobileTypes.SkeletalWarrior || e.Type == MobileTypes.Zombie ||
                        e.Type == MobileTypes.Ghost || e.Type == MobileTypes.Wraith || e.Type == MobileTypes.Vampire),
                        slug + " is inhabited by undead");
                    var corpses = fort.ArtHangings.Where(a => a.Value.StartsWith("undead_banner_")).Select(a => a.Key).ToArray();
                    Check(corpses.Length == 4 && corpses.All(r => r.GetComponent<FortSway>() != null) &&
                        corpses.Select(r => r.sharedMaterial.mainTexture).Distinct().Count() >= 2,
                        slug + " has four animated corpse hangings with varied art");
                }
                if (fort.Plan.Town)
                {
                    var doors = fort.transform.parent.GetComponentInChildren<DaggerfallStaticDoors>();
                    Check(doors != null && doors.Doors.Select(d => d.buildingKey).Distinct().Count() == location.Exterior.BuildingCount &&
                        Enumerable.Range(0, doors.Doors.Length).GroupBy(d => doors.Doors[d].buildingKey).All(group => group.Any(d =>
                        {
                            RaycastHit hit;
                            StaticDoor door;
                            return Physics.Raycast(doors.GetDoorPosition(d) + doors.GetDoorNormal(d) * 1.2f, -doors.GetDoorNormal(d),
                                out hit, 1.4f, worldMask, QueryTriggerInteraction.Ignore) &&
                                doors.HasHit(hit.point, out door) && door.buildingKey == group.Key;
                        })),
                        slug + " has a physically accessible native entrance to every civilian building");
                    var decorations = fort.transform.Find("Fort decorations");
                    var locals = decorations.GetComponentsInChildren<StaticNPC>().Where(n => n.Data.factionID == 518).ToArray();
                    var vendors = decorations.GetComponentsInChildren<FortStallKeeper>();
                    Check(locals.Length == 3 && locals.All(n => n.GetComponent<DaggerfallBillboard>() != null &&
                        n.GetComponent<Collider>() != null && n.GetComponent<Collider>().enabled) &&
                        vendors.Length == 2 && vendors.All(n => n.Npc != null && n.Npc.Data.factionID == 510),
                        slug + " has three talkable civilian billboards and two market stall keepers");
                    var patrols = fort.Soldiers.Where(s => FortSoldierRegistry.IsRedguard(s.Kind)).ToArray();
                    var ids = patrols.Select(s => s.GetComponent<SerializableEnemy>().LoadID).ToArray();
                    Check(patrols.Length == 3 && ids.Distinct().Count() == 3 &&
                        ids.SequenceEqual(host.Population(fort.LocationId).Soldiers) &&
                        patrols.All(s => !s.Hostile && !s.Posted && Physics.Raycast(s.Home + Vector3.up * 0.65f,
                            Vector3.down, 1.2f, worldMask, QueryTriggerInteraction.Ignore)),
                        slug + " has three peaceful Redguard patrols with persistent slots on the courtyard floor");
                    var start = patrols.Select(s => s.transform.position).ToArray();
                    bool oldAI = gm.DisableAI;
                    gm.DisableAI = false;
                    try
                    {
                        Run();
                        var walked = new bool[patrols.Length];
                        float walkDeadline = Time.realtimeSinceStartup + 9;
                        while (!walked.All(moved => moved) && Time.realtimeSinceStartup < walkDeadline)
                        {
                            if (GameManager.IsGamePaused) Run();
                            yield return null;
                            for (int p = 0; p < patrols.Length; p++)
                            {
                                Vector3 offset = patrols[p].transform.position - start[p];
                                offset.y = 0;
                                walked[p] |= offset.sqrMagnitude > 0.25f;
                            }
                        }
                        Check(patrols.Length == 3 && walked.All(moved => moved),
                            slug + " all three Redguard patrols walk in the courtyard");
                    }
                    finally { gm.DisableAI = oldAI; }
                }
                fort.Gate.OpenPermanently();
                float timeout = Time.realtimeSinceStartup + 5;
                while (fort.Gate.Motion.State.Value < 4 && Time.realtimeSinceStartup < timeout) yield return null;
                Vector3 arrival = fort.transform.TransformPoint(fort.Arrival);
                Vector3 court = fort.transform.TransformPoint(fort.Courtyard);
                Check(!Physics.Linecast(arrival + Vector3.up, court + Vector3.up, worldMask, QueryTriggerInteraction.Ignore),
                    slug + " has a clear walk through the open gate");
                int treadCount = 0;
                for (int j = 0; j <= 10; j++)
                {
                    Vector3 at = fort.transform.TransformPoint(Vector3.Lerp(fort.StairFoot, fort.StairTop, j / 10f));
                    if (Physics.Raycast(at + Vector3.up * 0.62f, Vector3.down, 1.1f, worldMask, QueryTriggerInteraction.Ignore))
                        treadCount++;
                }
                Check(treadCount == 11, slug + " has a supported stair route and rampart landing");
                var meshes = fort.GetComponentsInChildren<MeshRenderer>();
                var joins = meshes.Where(r => r.name == "Tower wall join" && r.bounds.max.y > fort.transform.position.y + 5.9f).ToArray();
                var drums = meshes.Where(r => r.name == "Tower drum deck" || r.name == "Battered desert tower deck").ToArray();
                if (joins.Length > 0 && drums.Length > 0)
                    Check(drums.Min(r => r.bounds.max.y) - joins.Max(r => r.bounds.max.y) > 0.03f,
                        slug + " drum decks clear their overlapping wall joins");
                Check(fort.DesertDecksHaveAccess(), slug + " has access to all fighting decks and the gatehouse roof");
                Check(fort.Ladders.All(fort.DesertLadderApproachesYard), slug + " new ladder approaches are inside the walls");
                bool climb = ladderCount == 0 && fort.Ladders.Count > 0;
                ladderCount += fort.Ladders.Count;

                if (slug == "nayira")
                {
                    Check(fort.Soldiers.Count(s => s.Kind == FortSoldierRegistry.MagesId) == 4,
                        "Nayira: four Mages Guild soldiers guard the observatory");
                    var arm = fort.transform.Find("Transit instrument");
                    var knob = fort.transform.Find("Turn the transit instrument");
                    Check(arm != null && knob != null && knob.GetComponent<DungeonTrigger>().TryActivate(),
                        "Nayira: the observatory instrument has a working control");
                    yield return new WaitForSecondsRealtime(3.1f);
                    Check(arm != null && Mathf.Abs(Mathf.DeltaAngle(arm.localEulerAngles.y, 90)) < 1,
                        "Nayira: the instrument turns to its other bearing");
                }
                if (slug == "qorad")
                {
                    Check(location.Exterior.Buildings.Any(b => b.FactionId == FightersGuild.FactionId) &&
                        fort.Soldiers.Count(s => s.Kind == FortSoldierRegistry.FightersId) == 4 &&
                        fort.Plan.Feature.Style == "Training",
                        "Qorad: native Fighters Guild hall, four Fighters Guild soldiers and a training yard");
                    var town = fort.transform.parent.GetComponent<DaggerfallLocation>();
                    var nativeMeshes = town.GetComponentInChildren<DaggerfallRMBBlock>().GetComponentsInChildren<DaggerfallMesh>();
                    var summer = nativeMeshes.SelectMany(m => m.GetComponent<MeshRenderer>().sharedMaterials)
                        .Select(m => m.mainTexture).ToArray();
                    town.CurrentSeason = ClimateSeason.Winter;
                    town.ApplyClimateSettings();
                    Check(summer.Length > 0 && nativeMeshes.All(m => m.Climate == ClimateBases.Desert) &&
                        summer.SequenceEqual(nativeMeshes.SelectMany(m => m.GetComponent<MeshRenderer>().sharedMaterials).Select(m => m.mainTexture)),
                        "Qorad: winter keeps the native civilian roofs and walls on desert textures");
                    town.CurrentSeason = ClimateSeason.Summer;
                    town.ApplyClimateSettings();

                    var guard = fort.Soldiers.FirstOrDefault(s => s.Kind == FortSoldierRegistry.FightersId);
                    if (guard != null)
                    {
                        var serializable = guard.GetComponent<SerializableEnemy>();
                        ulong idBefore = serializable.LoadID;
                        guard.GetComponent<SetupDemoEnemy>().ApplyEnemySettings(EntityTypes.EnemyClass,
                            FortSoldierRegistry.GarrisonId, MobileGender.Male, false);
                        guard.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(7, true);
                        var guardObject = guard.gameObject;
                        fort.Soldiers.Remove(guard);
                        UnityEngine.Object.Destroy(guard);
                        yield return null;
                        typeof(FortLevel).GetMethod("LinkGuards", BindingFlags.Instance | BindingFlags.NonPublic)
                            .Invoke(fort, new object[] { host.Population(fort.LocationId) });
                        var migrated = guardObject.GetComponent<FortSoldier>();
                        Check(migrated != null && migrated.Kind == FortSoldierRegistry.FightersId && serializable.LoadID == idBefore &&
                            guardObject.GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth == 7,
                            "Qorad: a guard from an older save keeps his identity and health when changing uniform");
                    }
                    var banners = fort.ArtHangings.Where(a => a.Value == "fighters_guild_banner").Select(a => a.Key).ToArray();
                    bool wasHD = DungeonArt.HD;
                    var setResolution = typeof(DungeonArt).GetMethod("SetResolution", BindingFlags.Static | BindingFlags.NonPublic);
                    try
                    {
                        foreach (bool hd in new[] { false, true })
                        {
                            setResolution.Invoke(null, new object[] { hd });
                            Check(banners.Length == 4 && banners.All(r =>
                            {
                                var texture = r.sharedMaterial.mainTexture;
                                return texture != null && texture.width == (hd ? 128 : 32) &&
                                    texture.filterMode == (hd ? FilterMode.Bilinear : FilterMode.Point);
                            }), "Qorad: all four Fighters Guild banners use " + (hd ? "HD" : "Vanilla") + " textures");
                        }
                    }
                    finally { setResolution.Invoke(null, new object[] { wasHD }); }
                }
                if (slug == "zahrun")
                {
                    var slab = fort.transform.Find("Reliquary seal");
                    var stone = fort.transform.Find("Reliquary seal stone");
                    float closed = slab == null ? 0 : slab.localPosition.y;
                    Check(stone != null && stone.GetComponent<DungeonTrigger>().TryActivate(),
                        "Zahrun: the seal stone releases the cache");
                    yield return new WaitForSecondsRealtime(2.2f);
                    Check(slab != null && closed - slab.localPosition.y > 1.6f, "Zahrun: the seal clears the cache entrance");
                }
                if (slug == "kavarad")
                {
                    var bell = fort.GetComponentInChildren<DungeonBell>();
                    Check(bell != null && bell.Clip != null && bell.Strike(), "Kavarad: the signal bell is installed and strikes");
                    yield return new WaitForSecondsRealtime(2.6f);
                    Check(bell != null && bell.Tolls == 1, "Kavarad: the signal bell completes a toll");
                }
                if (slug == "duskhar")
                {
                    var plate = fort.transform.Find("Reliquary pressure plate");
                    var slab = fort.transform.Find("Reliquary seal");
                    if (plate != null) FortMod.Warp(plate.position + Vector3.up * 0.1f, 0);
                    yield return new WaitForSecondsRealtime(2.5f);
                    Check(slab != null && slab.localPosition.y < 0, "Duskhar: stepping on the pressure plate opens the burial cache");
                }
                if (slug == "kharef")
                {
                    var boards = fort.GetComponentsInChildren<DungeonBreakable>().SingleOrDefault(b => b.Id == "desert-cache-boards");
                    var panel = fort.transform.Find("Cache boards/Boarded supply cache");
                    Check(boards != null && panel != null && boards.Damage(2) && !boards.IsBroken &&
                        boards.Damage() && boards.IsBroken && !panel.gameObject.activeSelf,
                        "Kharef: three strikes break the cache boards and remove their collision");
                }
                if (slug == "azmir")
                {
                    var deck = fort.transform.Find("Hoist carriage");
                    var lever = deck == null ? null : deck.Find("Travel lever");
                    if (deck != null) FortMod.Warp(deck.position + Vector3.up * 0.12f, 0);
                    yield return new WaitForSecondsRealtime(0.3f);
                    Check(lever != null && lever.GetComponent<DungeonTrigger>().TryActivate(), "Azmir: hoist lever works from the deck");
                    yield return new WaitForSecondsRealtime(3.3f);
                    Check(deck != null && deck.localPosition.y > 3 && gm.PlayerController.bounds.min.y > fort.transform.position.y + 3,
                        "Azmir: the hoist carries the player to the upper landing");
                }
                if (slug == "azhad" || slug == "dazir" || slug == "maraz" || slug == "hasrad")
                {
                    yield return Walk(court);
                    Vector3 foot = fort.transform.TransformPoint(fort.StairFoot), top = fort.transform.TransformPoint(fort.StairTop);
                    Vector3 approach = Vector3.ProjectOnPlane(top - foot, Vector3.up).normalized;
                    FortMod.Warp(foot - approach * 0.4f, YawTo(foot, top));
                    yield return new WaitForSecondsRealtime(0.3f);
                    yield return Walk(top);
                }
                if (climb)
                {
                    var ladder = fort.Ladders[0];
                    var foot = ladder.transform.position + ladder.transform.forward * 0.65f;
                    FortMod.Warp(foot, YawTo(foot, ladder.transform.position));
                    yield return new WaitForSecondsRealtime(0.35f);
                    int chance = DungeonLadder.SnapChance;
                    try
                    {
                        DungeonLadder.SnapChance = 0;
                        Check(ladder.Use() && ladder.Attached, slug + " courtyard ladder can be mounted from the yard");
                        for (int step = 0; step < 40 && ladder.Attached; step++)
                        {
                            ladder.Climb(1, false, 0.1f);
                            yield return null;
                        }
                        float deckY = gm.PlayerController.bounds.min.y - fort.transform.position.y;
                        Check(!ladder.Attached && deckY > 5.9f && deckY < 6.6f, slug + " courtyard ladder puts the player on the deck");
                    }
                    finally
                    {
                        ladder.Detach(false);
                        DungeonLadder.SnapChance = chance;
                    }
                }

                Vector3 view = fort.transform.TransformPoint(fort.Arrival + Vector3.back * 13 + Vector3.right * 23 + Vector3.up * 29);
                var now = DaggerfallUnity.Instance.WorldTime.Now;
                if (now.Hour >= 16 || now.Hour < 8) now.RaiseTime(((11 - now.Hour + 24) % 24) * 3600f);
                yield return Look(view, YawTo(view, fort.transform.position), 23, "hammerfell-" + slug);

                if (slug == "rashem" || slug == "qorad") yield return VisitCampaignTown(fort, location);

                if (fort.IsConjurerKeep) yield return ExerciseConjurerKeep(fort, slug, worldMask);

                if ((slug == "seyaz" || fort.IsConjurerKeep) && fort.CellarDoor != null)
                {
                    gm.PlayerEnterExit.TransitionDungeonInterior(fort.CellarDoor.transform,
                        new StaticDoor { doorType = DoorTypes.DungeonEntrance }, location);
                    yield return null;
                    Check(gm.PlayerEnterExit.IsPlayerInsideDungeon && gm.PlayerEnterExit.Dungeon != null,
                        slug + ": the keep hatch enters its playable dungeon");
                    gm.PlayerEnterExit.TransitionDungeonExterior(false);
                    yield return Wait(host);
                    Check(!gm.PlayerEnterExit.IsPlayerInsideDungeon, slug + ": the dungeon can be exited normally");
                }
            }
            Check(ladderCount > 0, "Hammerfell: isolated decks received courtyard ladders");
            if (conjurersOnly) yield break;
            bool previousResolution = FortSoldierRegistry.Vanilla;
            try
            {
                foreach (bool vanilla in new[] { true, false })
                {
                    FortSoldierRegistry.SetSprites(vanilla);
                    foreach (int kind in new[] { FortSoldierRegistry.FightersId, FortSoldierRegistry.PrisonerRedguardId, FortSoldierRegistry.RedguardId })
                    {
                        Texture2D idle, corpse;
                        var mobile = FortSoldierRegistry.Register(kind);
                        Check(TextureReplacement.TryImportTexture(mobile.FemaleTexture, 15, 0, out idle) &&
                            TextureReplacement.TryImportTexture(FortSoldierRegistry.CorpseOf(kind), 0, 0, out corpse) &&
                            (vanilla ? idle.height < 140 : idle.height > 160),
                            FortSoldierRegistry.NameOf(kind) + " has a native-loadable " + (vanilla ? "standard" : "HD") + " idle and corpse");
                        if (kind == FortSoldierRegistry.RedguardId)
                        {
                            Texture2D walk, attack, hurt;
                            Check(TextureReplacement.TryImportTexture(mobile.MaleTexture, 0, 3, out walk) &&
                                TextureReplacement.TryImportTexture(mobile.MaleTexture, 5, 5, out attack) &&
                                TextureReplacement.TryImportTexture(mobile.MaleTexture, 10, 0, out hurt),
                                "Redguard Soldier has native-loadable " + (vanilla ? "standard" : "HD") + " walk, attack and hurt frames");
                        }
                    }
                }
            }
            finally { FortSoldierRegistry.SetSprites(previousResolution); }
        }

        static IEnumerator ExerciseConjurerKeep(FortLevel fort, string slug, int worldMask)
        {
            var keep = fort.Plan.Buildings.Single(b => b.Kind == 38);
            float cell = fort.Plan.Cell;
            float x = (keep.X + keep.Width / 2f - fort.Plan.Width / 2f) * cell;
            float z = (keep.Z + keep.Depth / 2f - fort.Plan.Depth / 2f) * cell;
            float front = z - keep.Depth * cell / 2f;
            var actors = fort.GetComponentsInChildren<DaggerfallEnemy>()
                .Select(e => e.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity)
                .Where(e => e != null).ToArray();
            Check(actors.Select(e => e.MobileEnemy.ID).OrderBy(id => id)
                    .SequenceEqual(fort.Plan.Enemies.Select(e => (int)e.Type).OrderBy(id => id)) &&
                actors.Count(e => e.MobileEnemy.Affinity == MobileAffinity.Daedra) == 2 &&
                actors.Count(e => e.MobileEnemy.CastsMagic && e.EntityType == EntityTypes.EnemyClass) == 4 &&
                actors.All(e => e.Team == MobileTeams.Daedra),
                slug + ": spellcasters and two bound Daedra spawn as one garrison");
            Check(fort.Plan.Enemies.All(e => Physics.Raycast(fort.transform.TransformPoint(e.Position) + Vector3.up * 0.6f,
                Vector3.down, 1.05f, worldMask, QueryTriggerInteraction.Ignore)),
                slug + ": each encounter has a floor at its authored height");
            Check(fort.transform.Find("Summoning circle") != null, slug + ": the upper chamber has a summoning circle");

            FortMod.Warp(fort.Point(x, 0.06f, front - 1.6f), 0);
            yield return WalkLocal(fort, new Vector3(x, 0.06f, front + 1.5f), true);
            for (int floor = 1; floor <= fort.KeepFloorCount; floor++)
            {
                string stairs = floor == 1 ? "Keep lower stair" : floor == 2 ? "Keep upper stair" : "Keep stair " + floor;
                var treads = fort.GetComponentsInChildren<BoxCollider>()
                    .Where(c => c.name.StartsWith(stairs + " tread ")).OrderBy(c => c.bounds.max.y).ToArray();
                Check(treads.Length > 0 && treads.All(tread => !Physics.Raycast(
                    new Vector3(tread.bounds.center.x, tread.bounds.max.y + 0.05f, tread.bounds.center.z),
                    Vector3.up, 1.9f, worldMask, QueryTriggerInteraction.Ignore)),
                    slug + ": flight " + floor + " has standing headroom");
                if (treads.Length == 0) yield break;
                var start = fort.transform.InverseTransformPoint(treads.First().bounds.center);
                var end = fort.transform.InverseTransformPoint(treads.Last().bounds.center);
                var direction = Vector3.ProjectOnPlane(end - start, Vector3.up).normalized;
                start -= direction * 0.35f;
                end += direction * 0.32f;
                start.y = FortLevel.KeepLevel(floor - 1);
                end.y = FortLevel.KeepLevel(floor);
                yield return WalkLocal(fort, start, true);
                yield return WalkLocal(fort, end, true);
            }
            float feet = GameManager.Instance.PlayerController.bounds.min.y - fort.transform.position.y;
            Check(Mathf.Abs(feet - FortLevel.KeepLevel(fort.KeepFloorCount)) < 0.5f,
                slug + ": walked from the courtyard door to the roof, " + feet.ToString("0.0") + " m above the yard");
            float chamber = FortLevel.KeepLevel(fort.KeepFloorCount - 1);
            Vector3 view = fort.Point(x + 4.6f, chamber + 0.08f, z - 3.5f);
            yield return Look(view, YawTo(view, fort.Point(x + 2.8f, chamber, z + 0.15f)), 12, "conjurer-" + slug + "-chamber");
        }
    }
}
