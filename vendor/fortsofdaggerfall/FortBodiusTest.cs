using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace FortsOfDaggerfall
{
    // "fortbodius" mode (0.9.2 playtest round): keep windows, Fort Bodius's palisade (gates, towers, archers, arrival),
    // the roof companions standing on the roof and the sitting companion's leg on the bed.
    public static partial class FortSelfTest
    {
        static bool bodiusMode;
        static IEnumerator Look(Vector3 world, float yaw, float pitch, string shot)
        {
            FortMod.Warp(world, yaw); Face(yaw, pitch);
            yield return new WaitForSecondsRealtime(.6f); Face(yaw, pitch); yield return new WaitForEndOfFrame(); Shot(shot);
        }
        static float YawTo(Vector3 from, Vector3 to) { return Mathf.Atan2(to.x - from.x, to.z - from.z) * Mathf.Rad2Deg; }
        static float LocalY(FortLevel f, Vector3 world) { return f.transform.InverseTransformPoint(world).y; }
        static IEnumerator ExerciseBodius(FortMod host)
        {
            var gm = GameManager.Instance;
            yield return Visit(host, "bodius"); var f = Nearest(); Run(); yield return new WaitForSecondsRealtime(1.5f);
            Check(f != null && f.Plan.Special == "Bodius", "bodius: Fort Bodius streams"); if (f == null) yield break;
            var exteriorTraps = f.GetComponent<FortExteriorTraps>();
            if (FortExteriorTraps.Available)
                Check(exteriorTraps != null && exteriorTraps.Registered && exteriorTraps.Traps.Count() <= 3 &&
                    exteriorTraps.Traps.All(t => !f.IsMoat(t.transform.position)),
                    "bodius: Dungeon Traps supplies up to three dry exterior courtyard traps");
            else Check(exteriorTraps == null, "bodius: forts load without Dungeon Traps");
            var braziers = f.Plan.Decorations.Where(d => d.Name.StartsWith("Approach brazier ")).ToArray();
            var gatehouse = f.Plan.Buildings.Single(b => b.Step == f.Plan.MainGateStep);
            float innerFace = (gatehouse.Z - f.Plan.Depth / 2f) * f.Plan.Cell;
            Check(braziers.Length == 2 && braziers.All(b =>
                f.transform.Find("Fort decorations/" + b.Name) != null && b.Position.z < innerFace &&
                !f.IsMoat(f.transform.TransformPoint(b.Position))),
                "bodius: both entrance braziers stand clear of the moat on the courtyard side");
            Vector3 player = f.transform.InverseTransformPoint(gm.PlayerObject.transform.position);
            Check(Mathf.Abs(player.z) > f.PalisadeZ + 2 && Mathf.Abs(player.x) < 3, "bodius: fast travel lands outside the palisade's main gateway (" + player.x.ToString("0.0") + ", " + player.z.ToString("0.0") + ")");
            yield return Look(f.Point(0, 0.2f, innerFace - 7.5f), 0, 0, "bodius-courtyard-braziers");
            Check(f.PalisadeGates.Count == 4 && f.TowerLadders.Count == 4 && f.PalisadeGates.All(g => g.Ladder != null), "bodius: palisade has 4 gateways with walk ladders and 4 tower ladders");
            // The palisade stands on the levelled ground DFU gives the location.
            var terrain = gm.StreamingWorld.GetTerrainFromPixel(f.MapPixel.x, f.MapPixel.y).GetComponent<Terrain>();
            var feet = new[] { new Vector3(f.PalisadeX, 0, f.PalisadeZ), new Vector3(-f.PalisadeX, 0, f.PalisadeZ), new Vector3(f.PalisadeX, 0, -f.PalisadeZ), new Vector3(-f.PalisadeX, 0, -f.PalisadeZ) }
                .Concat(f.PalisadeGates.Select(g => g.Centre)).Concat(new[] { f.TravelArrival }).ToList();
            var gaps = feet.Select(p => { var w = f.transform.TransformPoint(p); return terrain.SampleHeight(w) + terrain.transform.position.y - f.transform.position.y; }).ToList();
            Check(gaps.All(g => Mathf.Abs(g) < 0.35f), "bodius: ground under the palisade is level with the fort (" + string.Join(", ", gaps.Select(g => g.ToString("0.00")).ToArray()) + ")");

            // Archers on the towers.
            var archers = f.GetComponentsInChildren<DaggerfallEnemy>().Where(e => ((EnemyEntity)e.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.ID == (int)MobileTypes.Archer).ToList();
            int onTowers = f.PalisadeArcherSpots.Count(s => archers.Any(a => { var l = f.transform.InverseTransformPoint(a.transform.position); return new Vector2(l.x - s.x, l.z - s.z).magnitude < 1.6f && l.y > s.y; }));
            Check(onTowers == 4, "bodius: a bandit archer stands on each of the 4 towers (" + onTowers + ")");
            var enemies = f.GetComponentsInChildren<DaggerfallEnemy>();
            Check(f.PalisadeFighterSpots.Count == 3 && f.PalisadeFighterSpots.All(s => !f.IsMoat(f.transform.TransformPoint(s)) &&
                enemies.Any(e => e.MobileUnit.Enemy.ID == (int)MobileTypes.Barbarian &&
                    Vector3.Distance(e.transform.position, f.transform.TransformPoint(s + Vector3.up)) < 1)),
                "bodius: three melee fighters stand on dry ground between the walls");
            var jailer = f.Plan.Enemies.First(e => e.Type == MobileTypes.Warrior).Position;
            Check(enemies.Any(e => e.MobileUnit.Enemy.ID == (int)MobileTypes.Warrior &&
                Vector3.Distance(e.transform.position, f.transform.TransformPoint(jailer + Vector3.up)) < 1) &&
                f.CageSpots.Take(4).All(c => enemies.Where(e => e.MobileUnit.Enemy.ID == (int)MobileTypes.Warrior).All(e =>
                {
                    Vector3 local = f.transform.InverseTransformPoint(e.transform.position) - c.Floor;
                    return Mathf.Abs(local.x + 0.2f) >= 1.45f || Mathf.Abs(local.z) >= 1.6f || local.y >= 2.55f;
                })), "bodius: the jailer spawns by the keep entrance and the ground-floor cages contain no guards");
            Vector3 post = f.PalisadeArcherSpots[0];
            var lookoutEnemy = archers.OrderBy(a => Vector3.Distance(a.transform.position, f.transform.TransformPoint(post))).FirstOrDefault();
            if (lookoutEnemy != null)
            {
                Vector3 shootingTarget = f.Point(post.x + 30, 0.2f, post.z);
                FortMod.Warp(shootingTarget, 270);
                lookoutEnemy.transform.forward = Vector3.right;
                var caster = lookoutEnemy.GetComponent<DaggerfallEntityBehaviour>();
                bool oldAI = gm.DisableAI, oldGodMode = gm.PlayerEntity.GodMode;
                bool fired = false;
                try
                {
                    gm.PlayerEntity.GodMode = true;
                    gm.DisableAI = false;
                    float deadline = Time.realtimeSinceStartup + 15;
                    while (!fired && Time.realtimeSinceStartup < deadline)
                    {
                        yield return null;
                        fired = Object.FindObjectsOfType<DaggerfallMissile>().Any(m => m.IsArrow && m.Caster == caster);
                    }
                }
                finally { gm.DisableAI = oldAI; gm.PlayerEntity.GodMode = oldGodMode; }
                Check(fired, "bodius: a tower lookout fires a native arrow at the player on the ground");
            }

            // Gates: locked native doors; both leaves move together; unlocking is remembered.
            var north = f.PalisadeGates.First(g => g.Side == "north"); var leaves = north.Leaves;
            Check(leaves.All(l => l.IsLocked && l.IsClosed && l.GetComponent<BoxCollider>().enabled), "bodius: north gate leaves are closed and locked (lock " + leaves[0].CurrentLockValue + ")");
            yield return Look(f.Point(f.TravelArrival.x, 0.2f, f.TravelArrival.z), YawTo(f.TravelArrival, north.Centre), -6, "bodius-palisade-gate-outside");
            leaves[0].ToggleDoor(true); yield return new WaitForSecondsRealtime(.3f);
            Check(leaves.All(l => l.IsClosed), "bodius: a locked gate does not open when used");
            leaves[0].CurrentLockValue = 0; leaves[0].ToggleDoor(true); yield return new WaitForSecondsRealtime(3f);
            Check(leaves.All(l => l.IsOpen) && north.Pair.Unlocked.Used && !leaves[1].IsLocked, "bodius: picking one leaf opens both and the gate is remembered unlocked");
            Vector3 within = north.Centre + north.Inside * 9;
            yield return Look(f.Point(within.x, 0.2f, within.z), YawTo(within, north.Centre), -8, "bodius-palisade-gate-open-inside");
            leaves[1].ToggleDoor(true); yield return new WaitForSecondsRealtime(3f);
            Check(leaves.All(l => l.IsClosed), "bodius: closing one leaf closes both");
            var fighter = enemies.Where(e => e.MobileUnit.Enemy.ID == (int)MobileTypes.Barbarian)
                .OrderBy(e => (e.transform.position - f.transform.TransformPoint(north.Centre)).sqrMagnitude).FirstOrDefault();
            if (fighter != null)
            {
                var leaf = leaves[0].GetComponent<BoxCollider>().bounds.center;
                var inside = f.transform.TransformDirection(north.Inside);
                fighter.transform.position = leaf + inside * 1.1f + Vector3.down * 0.65f;
                fighter.transform.forward = -inside;
                FortMod.Warp(leaf - inside * 2.5f + Vector3.down * 1.5f, 180);
                var senses = fighter.GetComponent<EnemySenses>();
                senses.Target = gm.PlayerEntityBehaviour;
                senses.HasEncounteredPlayer = true;
                bool aiWasDisabled = gm.DisableAI, godMode = gm.PlayerEntity.GodMode;
                try
                {
                    gm.PlayerEntity.GodMode = true;
                    gm.DisableAI = false;
                    yield return new WaitForSecondsRealtime(3);
                }
                finally { gm.DisableAI = aiWasDisabled; gm.PlayerEntity.GodMode = godMode; }
                Check(senses.Target == gm.PlayerEntityBehaviour && leaves.All(l => l.IsClosed && !l.IsLocked),
                    "bodius: an alerted fighter leaves a closed, unlocked palisade gate shut");
            }
            var south = f.PalisadeGates.First(g => g.Side == "south"); int blows = 0;
            while (south.Leaves.All(l => l.IsLocked) && blows < 300) { south.Leaves[blows % 2].AttemptBash(false); blows++; }
            yield return new WaitForSecondsRealtime(3f);
            Check(south.Leaves.All(l => l.IsOpen), "bodius: bashing the south gate open (" + blows + " blows) opens both leaves");

            // Towers and the walk.
            var tower = f.PalisadeArcherSpots[0]; Vector3 view = tower + new Vector3(-Mathf.Sign(tower.x) * 12, 0, -Mathf.Sign(tower.z) * 9);
            yield return Look(f.Point(view.x, 0.2f, view.z), YawTo(view, tower), -14, "bodius-palisade-tower");
            Vector3 walkView = new Vector3(f.PalisadeX - 14, 0, 6);
            yield return Look(f.Point(walkView.x, 0.2f, walkView.z), 90 + 25, -8, "bodius-palisade-walk");
            Vector3 lookout = tower - new Vector3(Mathf.Sign(tower.x), 0, Mathf.Sign(tower.z)) * 0.9f;
            yield return Look(f.Point(lookout.x, FortLevel.TowerDeck + 0.1f, lookout.z), YawTo(lookout, Vector3.zero), 6, "bodius-palisade-from-tower");

            // Keep windows.
            Check(f.KeepWindowList.Count >= 6 && f.KeepWindowList.All(w => w.Storey >= 1), "bodius: keep has " + f.KeepWindowList.Count + " windows on its upper storeys");
            var front = f.KeepWindowList.Where(w => w.Outward.z < -0.5f).ToList();
            Check(front.Count == 4, "bodius: the keep's front (door) face has " + front.Count + " windows");
            Check(f.ArtHangings.Where(h => h.Key != null).All(h => f.KeepWindowList.All(w => !h.Key.bounds.Intersects(new Bounds(f.transform.TransformPoint(w.Centre), new Vector3(1.2f, FortLevel.WindowRise + 0.45f, 1.2f))))),
                "bodius: no banner or hanging crosses a window");
            int open = 0;
            foreach (var w in f.KeepWindowList)
            {
                Vector3 from = f.transform.TransformPoint(w.Centre + w.Outward * 1.5f); RaycastHit hit;
                if (Physics.Raycast(from, -f.transform.TransformDirection(w.Outward), out hit, 1.6f, ~0, QueryTriggerInteraction.Ignore) && hit.collider.name == "Keep window bar") open++;
            }
            Check(open == f.KeepWindowList.Count, "bodius: every window is an open hole down to its safety bar (" + open + ")");
            Debug.Log("[Forts] Bodius windows: " + string.Join("; ", f.KeepWindowList.Select(w => w.Outward + " storey " + w.Storey + " at " + w.Centre).ToArray()));
            var keep = f.Plan.Buildings.First(b => b.Kind == 38);
            Vector3 kp = new Vector3((keep.X + keep.Width / 2f) * f.Plan.Cell - f.Plan.Width * f.Plan.Cell / 2, 0, (keep.Z + keep.Depth / 2f) * f.Plan.Cell - f.Plan.Depth * f.Plan.Cell / 2);
            Vector3 southView = new Vector3(kp.x - 2, 0, kp.z - 15), eastView = new Vector3(kp.x + 15, 0, kp.z + 2);
            yield return Look(f.Point(southView.x, 0.2f, southView.z), YawTo(southView, kp), -24, "bodius-keep-windows-south");
            yield return Look(f.Point(eastView.x, 0.2f, eastView.z), YawTo(eastView, kp), -24, "bodius-keep-windows-east");
            foreach (var inside in f.KeepWindowList.Where(w => w.Storey <= 2).GroupBy(w => w.Storey).Select(g => g.First()))
            {
                Vector3 stand = inside.Centre - inside.Outward * 3.2f; stand.y = FortLevel.KeepLevel(inside.Storey) + 0.1f;
                yield return Look(f.Point(stand.x, stand.y, stand.z), Mathf.Atan2(inside.Outward.x, inside.Outward.z) * Mathf.Rad2Deg, 0, "bodius-keep-window-inside-" + inside.Storey);
            }

            var heaps = f.GetComponentsInChildren<DaggerfallLoot>().Where(l => l.name.StartsWith("Warlord's coin heap")).ToList();
            Check(heaps.Count == 4 && heaps.All(h => Mathf.Abs(LocalY(f, h.GetComponent<Renderer>().bounds.min) - FortLevel.KeepLevel(1)) < 0.05f),
                "bodius: the throne room's coin heaps lie on the floor (" + string.Join(", ", heaps.Select(h => (LocalY(f, h.GetComponent<Renderer>().bounds.min) - FortLevel.KeepLevel(1)).ToString("0.00")).ToArray()) + ")");
            // Companions: the 186 figures stand on the roof; the sitting one's folded leg lies on the mattress.
            float roof = FortLevel.KeepLevel(f.KeepFloorCount);
            var tall = f.Companions.Where(c => c != null && c.GetComponent<Billboard>().Summary.Archive == 186).ToList();
            Check(tall.Count == 3 && tall.All(c => Mathf.Abs(LocalY(f, c.GetComponent<Renderer>().bounds.min) - roof) < 0.05f),
                "bodius: the three 186 companions stand on the keep roof (" + string.Join(", ", tall.Select(c => (LocalY(f, c.GetComponent<Renderer>().bounds.min) - roof).ToString("0.00")).ToArray()) + ")");
            if (tall.Count > 0)
            {
                Vector3 c = f.transform.InverseTransformPoint(tall[0].transform.position), stand = new Vector3(kp.x - 2.5f, roof + 0.1f, kp.z + 0.5f);
                yield return Look(f.Point(stand.x, stand.y, stand.z), YawTo(stand, c), 10, "bodius-roof-companions");
            }
            var sitter = f.Companions.FirstOrDefault(c => c != null && c.GetComponent<Billboard>().Summary.Archive == 184 && c.GetComponent<Billboard>().Summary.Record == 11);
            var bed = f.transform.Find("Warlord's great bed");
            if (sitter != null && bed != null)
            {
                float top = bed.GetComponent<Renderer>().bounds.max.y; var bb = sitter.GetComponent<Renderer>().bounds;
                float leg = bb.min.y + bb.size.y * FortLevel.BedLegLine;
                Check(Mathf.Abs(leg - top) < 0.03f, "bodius: the sitting companion's folded leg is level with the bed top (" + (leg - top).ToString("0.000") + " m)");
                Vector3 s = f.transform.InverseTransformPoint(sitter.transform.position), b = f.transform.InverseTransformPoint(bed.position);
                Vector3 away = new Vector3(s.x - b.x, 0, s.z - b.z); if (away.sqrMagnitude < 0.01f) away = Vector3.left; away.Normalize();
                Vector3 stand = new Vector3(b.x, FortLevel.KeepLevel(2) + 0.1f, b.z) + away * 3.4f;
                yield return Look(f.Point(stand.x, stand.y, stand.z), YawTo(stand, b), 14, "bodius-bed-companion");
            }
            else Check(false, "bodius: sitting companion and bed found");
            yield return Round093(host);
            yield return Round095(host);
            yield return ExerciseWatergate(host);
            yield return ExerciseDungeonPrisoners(host);
        }
        // 0.9.5: a freed prisoner's second word is a short reminder; snapping ladders (who may snap, groups, three-day repair).
        static IEnumerator Round095(FortMod host)
        {
            var gm = GameManager.Instance;
            yield return Visit(host, "bodius"); var f = Nearest(); Run(); yield return new WaitForSecondsRealtime(1.5f);
            // Each prisoner's enemy shows the look saved in her record.
            var looks = f.PrisonerWalkers.Where(w => w != null).Select(w => new { W = w, R = w.GetComponent<FortPrisonerTalk>().Record }).ToList();
            Check(looks.Count > 0 && looks.All(x => ((DaggerfallWorkshop.Game.Entity.EnemyEntity)x.W.GetComponent<DaggerfallEntityBehaviour>().Entity).MobileEnemy.ID == x.R.Look) &&
                looks.All(x => x.W.GetComponent<DaggerfallEnemy>().MobileUnit.Enemy.FemaleTexture == FortSoldierRegistry.ArchiveOf(x.R.Look)),
                "prisoner: each captive wears the look saved in her record");
            foreach (int look in FortSoldierRegistry.PrisonerKinds.Skip(1))
            {
                var one = looks.FirstOrDefault(x => x.R.Look == look); if (one == null) continue;
                Vector3 at = one.W.transform.position; FortMod.Warp(at + Vector3.back * 3.2f + Vector3.down * 0.9f, 0);
                yield return new WaitForSecondsRealtime(.6f); Face(0, 6); yield return new WaitForEndOfFrame(); Shot("prisoner-look-" + look);
            }
            var walker = f.PrisonerWalkers.FirstOrDefault(w => w != null && w.GetComponent<FortPrisonerTalk>().Record.State == FortPrisoner.Caged);
            if (walker != null)
            {
                var talk = walker.GetComponent<FortPrisonerTalk>(); talk.Cage.Mover.Toggle(); yield return new WaitForSecondsRealtime(4);
                FortPrisoners.TalkInFort(talk.Record, f); DaggerfallUI.Instance.PopToHUD();
                bool told = talk.Record.State == FortPrisoner.Told;
                FortPrisoners.TalkInFort(talk.Record, f); yield return new WaitForSecondsRealtime(.4f); yield return new WaitForEndOfFrame(); Shot("prisoner-second-talk");
                DaggerfallUI.Instance.PopToHUD();
                Check(told && talk.Record.State == FortPrisoner.Told, "prisoner: talking to her again keeps her waiting at " + talk.Record.Inn + " (screenshot prisoner-second-talk)");
            }
            else Check(false, "prisoner: a caged prisoner to free");
            // Ladders: tower ladders are each the only way up; the four wall-walk ladders share the walk.
            var towers = f.TowerLadders.ToList(); var walks = f.PalisadeGates.Select(g => g.Ladder).Where(l => l != null).ToList();
            Check(towers.Count == 4 && towers.All(l => !l.Snappable), "ladders: Bodius's tower ladders (each the only way up) never snap");
            Check(walks.Count == 4 && walks.All(l => l.Snappable && l.MaySnap != null && l.MaySnap()), "ladders: the four wall-walk ladders may snap while another one stands");
            for (int i = 0; i < 3; i++) walks[i].Snap();
            Check(!walks[3].MaySnap(), "ladders: the last sound wall-walk ladder holds");
            var state = host.Population(f.LocationId);
            Check(state.BrokenLadders != null && state.BrokenLadders.Length == 3, "ladders: three breaks are recorded");
            var l0 = walks[0].transform; FortMod.Warp(l0.position + l0.forward * 3 + Vector3.up * 0.1f, Mathf.Atan2(-l0.forward.x, -l0.forward.z) * Mathf.Rad2Deg);
            yield return new WaitForSecondsRealtime(.6f); Face(Mathf.Atan2(-l0.forward.x, -l0.forward.z) * Mathf.Rad2Deg, -12); yield return new WaitForEndOfFrame(); Shot("ladder-snapped");
            // One break is four days old: back at the fort it is mended; the other two are still broken.
            state.BrokenLadderTimes[0] -= 4 * 24 * 60;
            int mended = state.BrokenLadders[0];
            yield return Visit(host, "rookwatch"); var r = Nearest();
            Check(r != null && r.AllLadders.Count > 0 && r.AllLadders.Any(l => !l.Snappable), "ladders: Rookwatch keeps at least one ladder that never snaps (" + (r != null ? r.AllLadders.Count(l => !l.Snappable) + " of " + r.AllLadders.Count : "?") + ")");
            yield return Visit(host, "bodius"); f = Nearest(); yield return new WaitForSecondsRealtime(1);
            Check(f.AllLadders.Count(l => l.Broken) == 2 && !f.AllLadders[mended].Broken, "ladders: after three days a broken ladder is mended, newer breaks stay (" + f.AllLadders.Count(l => l.Broken) + " broken)");
        }
        // 0.9.3 playtest round: soldiers 3% larger, Fort Vocco's keep tower chest, no ladder standing in a stair (Rookwatch).
        static IEnumerator Round093(FortMod host)
        {
            yield return Visit(host, "rookwatch"); var r = Nearest();
            Check(r != null && r.RemovedLadders.Count > 0, "ladders: Rookwatch's ladder in the rampart stair is gone (" + (r != null ? string.Join(", ", r.RemovedLadders.ToArray()) : "?") + ")");
            if (r != null)
            {
                var stairs = r.GetComponentsInChildren<Renderer>(true).Where(x => x.name.IndexOf("stair", System.StringComparison.OrdinalIgnoreCase) >= 0 && x.GetComponentInParent<DungeonSystems.DungeonLadder>() == null).Select(x => x.bounds).ToList();
                int left = r.GetComponentsInChildren<DungeonSystems.DungeonLadder>().Count(l => { var b = l.GetComponentsInChildren<Renderer>().Select(x => x.bounds).Aggregate((a, c) => { a.Encapsulate(c); return a; }); b.Expand(-0.06f); return stairs.Any(s => s.Intersects(b)); });
                Check(left == 0, "ladders: no ladder left in a stair at Rookwatch");
                Vector3 top = r.Plan.StairTop, foot = r.Plan.StairFoot, dir = (top - foot); dir.y = 0; dir.Normalize(); Vector3 stand = foot - dir * 3;
                yield return Look(r.Point(stand.x, 0.2f, stand.z), Mathf.Atan2(dir.x, dir.z) * Mathf.Rad2Deg, -18, "rookwatch-stair-top");
            }
            yield return Visit(host, "vocco"); var v = Nearest(); Run(); yield return new WaitForSecondsRealtime(1.5f);
            Check(v != null && v.GetComponent<FortExteriorTraps>() == null, "vocco: towns have no exterior traps");
            var chest = v != null ? v.transform.Find("Keep tower chest") : null;
            Check(chest != null && chest.GetComponent<DaggerfallLoot>().Items.Count >= 4, "vocco: a treasure chest of mid-tier loot on the keep tower's top floor (" + (chest != null ? chest.GetComponent<DaggerfallLoot>().Items.Count + " items" : "none") + ")");
            if (chest != null)
            {
                Vector3 c = v.transform.InverseTransformPoint(chest.position); Vector3 stand = c + new Vector3(-0.9f, 0, 0);
                float gap = LocalY(v, chest.GetComponent<Renderer>().bounds.min) - v.TowerChestSpot.Value.y;
                Check(Mathf.Abs(gap) < 0.05f, "vocco: the chest stands on the tower floor (" + gap.ToString("0.00") + " m)");
                DaggerfallUI.Instance.PopToHUD();
                yield return Look(v.Point(stand.x, v.TowerChestSpot.Value.y + 0.1f, stand.z) + Vector3.zero, 90, 25, "vocco-tower-chest");
            }
            var guards = v != null ? v.Soldiers.Where(g => g != null).ToList() : new System.Collections.Generic.List<FortSoldier>();
            float tall = guards.Count > 0 ? guards[0].GetComponent<CharacterController>().height : 0;
            Check(guards.Count > 0 && tall > 1.95f, "soldiers: a Vocco soldier stands " + tall.ToString("0.00") + " m (3% up from 1.92)");
            if (v != null && v.Bell != null) yield return ExerciseBell(v);
        }
    }
}
