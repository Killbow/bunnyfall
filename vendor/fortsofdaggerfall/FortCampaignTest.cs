using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Weather;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        // The campaign forts (62016-62037) by default; "forthighrock" passes the 0.8.0 High Rock range.
        static IEnumerator ExerciseCampaign(FortMod host,int first=FortMod.CampaignFirstId,int last=FortMod.CampaignLastId,int expectTowns=10,int expectDungeons=12)
        {
            var gm=GameManager.Instance;
            gm.PlayerEntity.GodMode=true;   // 1.0.4: the walking tour is no fight; the disposable player died at Foxbarrow and failed 19 checks
            var designs=new HashSet<string>();
            int towns=0,dungeons=0,detPeople=0,detExpected=0;
            var themes=new HashSet<DFRegion.DungeonTypes>();
            bool gibbetTested=false,stallShot=false,batherShot=false;
            // DET asset names, logged so its NPC flats can be chosen for dressing.
            if(host.Det!=null && host.Det.ModInfo!=null && host.Det.ModInfo.Files!=null)
                Debug.Log("[Forts] DET flats: "+string.Join(",",host.Det.ModInfo.Files.Where(f=>System.Text.RegularExpressions.Regex.IsMatch(System.IO.Path.GetFileName(f),@"^\d+_\d+-\d+")).Select(f=>System.IO.Path.GetFileNameWithoutExtension(f)).ToArray()));
            // Every keep's borrowed vanilla layout must carry quest spawn and item markers.
            for(int keep=first==FortMod.CampaignFirstId ? FortMod.LocationId : first;keep<=last;keep++)
            {
                DFLocation site;
                if(!host.Find(out site,keep) || site.MapTableData.LocationType!=DFRegion.LocationTypes.DungeonKeep)continue;
                var markers=CountQuestMarkers(site);
                Check(site.HasDungeon && site.Dungeon.Blocks.Length==8 && site.Dungeon.Blocks.Count(b=>b.IsStartingBlock)==1 && markers[0]>0 && markers[1]>0,
                    site.Name+" dungeon has "+site.Dungeon.Blocks.Length+" blocks, "+markers[0]+" quest spawn and "+markers[1]+" quest item markers");
            }
            for(int id=first;id<=last;id++)
            {
                DFLocation location;
                bool found=host.Find(out location,id);
                Check(found && location.HasDungeon==(location.MapTableData.LocationType==DFRegion.LocationTypes.DungeonKeep),"new fort "+id+" has a unique destination; keeps have a dungeon");
                if(!found)continue;
                EnsureDaylight();
                host.Travel(id);
                yield return Wait(host);
                var fort=host.GetLevel(id);
                Check(fort!=null && gm.PlayerGPS.CurrentLocation.Name==location.Name,location.Name+" streams at its world site");
                if(fort==null)continue;
                var type=location.MapTableData.LocationType;
                bool town=type==DFRegion.LocationTypes.TownVillage || type==DFRegion.LocationTypes.TownHamlet;
                if(town)towns++;else dungeons++;
                Check(fort.Plan.Town==town && (town || type==DFRegion.LocationTypes.DungeonKeep) &&
                    designs.Add(fort.Plan.SourceSHA256) && fort.Plan.Feature!=null,
                    location.Name+" uses a distinct decorated AIV and standard travel category");
                // Soldier slots hold Daggerfall soldiers (0.7.0) and the orc woman sits in the keep (0.7.1), not in the yard.
                var slots=fort.SoldierSlots();
                var placed=fort.Plan.Decorations.Where((d,i)=>!slots.Contains(i) && !(d.Archive==FortLevel.OrcWomanArchive && d.Record==FortLevel.OrcWomanRecord)).ToArray();
                int dressing=placed.Count(d=>d.Name.StartsWith("Dressing "));
                var dressed=fort.transform.Find("Fort decorations");
                Check(dressing>0 && dressed!=null && dressed.Cast<Transform>().Count(t=>t.name.StartsWith("Dressing ") && t.GetComponent<DaggerfallBillboard>()!=null)==dressing,
                    location.Name+" builds all "+dressing+" courtyard dressing props");
                int people=placed.Count(d=>d.Faction!=0)+fort.ExtraTalkers.Count+fort.RmbFolk;   // + Bodius companions, Mageshold mages; 1.0.4: + the market folk (0.26)
                var npcs=fort.GetComponentsInChildren<StaticNPC>(true).Where(n=>n.GetComponentInParent<FortNoble>()==null).ToArray();
                Check(npcs.Length==people && npcs.All(n=>n.Data.factionID!=0 && new[]{n.transform,n.transform.parent}.Any(t=>t!=null && t.GetComponent<Collider>()!=null && t.GetComponent<Collider>().enabled)),
                    location.Name+" has "+people+" talkable dressing NPCs (found "+npcs.Length+": "+string.Join(", ",npcs.Select(x=>x.transform.parent==null?x.name:x.transform.parent.name).ToArray())+")");
                // Outdoor people never use the aproned innkeeper sprites; owner-chosen DET flats render with real textures.
                var outdoor=placed.Where(d=>d.Faction!=0 || d.Archive>=10000).ToArray();
                var shown=fort.GetComponentsInChildren<DaggerfallBillboard>(true).Where(b=>b.Summary.Archive>=10000 && b.gameObject!=fort.OrcWoman && b.gameObject!=fort.Venerant && !fort.ExtraTalkers.Contains(b.gameObject)).ToArray();   // keep people are not yard dressing
                detPeople+=shown.Length;detExpected+=outdoor.Count(d=>d.Archive>=10000);
                Check(!outdoor.Any(d=>d.Archive==182 && new[]{1,3,7,8}.Contains(d.Record)) &&
                    shown.All(b=>b.GetComponent<Renderer>().sharedMaterial!=null && b.GetComponent<Renderer>().sharedMaterial.mainTexture!=null) &&
                    shown.Length==outdoor.Count(d=>d.Archive>=10000),
                    location.Name+" outdoor people avoid innkeeper sprites; "+shown.Length+" DET people render");
                CheckFurniture(fort,location);
                if(!town)
                {
                    var theme=location.MapTableData.DungeonType;
                    bool orcKeep=theme==DFRegion.DungeonTypes.OrcStronghold || fort.Plan.Special=="Bodius";   // Bodius keeps a cage prison (0.9.0)
                    var gibbet=fort.transform.Find("Gibbet cage 1");
                    Check(orcKeep ? gibbet==null && fort.transform.Find("Prison cage 2 sliding gate")!=null : gibbet!=null,
                        location.Name+" "+theme+" keep has its "+(orcKeep ? "lever cages" : "hanging gibbet cage"));
                    // Sound emitters: portcullis and both winch wheels, then each cage's moving part and lever.
                    var emitters=fort.GetComponentsInChildren<DaggerfallAudioSource>(true).Select(a=>a.name).ToArray();
                    string[] expected=orcKeep ? new[]{"Portcullis","Outer gate winch wheel","Inner gate winch wheel","Prison cage 1 sliding gate","Prison cage 1 lever","Prison cage 2 sliding gate","Prison cage 2 lever"}
                        : new[]{"Portcullis","Outer gate winch wheel","Inner gate winch wheel","Gibbet cage 1 door hinge","Gibbet cage 1 lever"};
                    Check(expected.All(e=>emitters.Contains(e)),location.Name+" gate, winches, cages and levers have native sound emitters");
                    if(themes.Add(theme))yield return ShowKeep(fort,theme);
                    if(gibbet!=null && !gibbetTested) { gibbetTested=true;yield return ExerciseGibbet(fort,location); }
                    // Orc keeps seat the DET orc woman inside, clear of the furniture; she is not left out in the yard.
                    var woman=fort.OrcWoman;
                    System.Func<GameObject,Vector2> flat=g=>{var q=fort.transform.InverseTransformPoint(g.transform.position);return new Vector2(q.x,q.z);};
                    Check(woman==null || fort.CellarDoor==null || Vector2.Distance(flat(woman),flat(fort.CellarDoor))>2f,location.Name+" keeps the orc woman clear of the cellar hatch");
                    bool orcs=theme==DFRegion.DungeonTypes.OrcStronghold;
                    Check(orcs==(woman!=null) && !fort.GetComponentsInChildren<DaggerfallBillboard>(true).Any(b=>b.Summary.Archive==FortLevel.OrcWomanArchive && b.gameObject!=woman),
                        location.Name+(orcs ? " seats the orc woman inside its keep" : " has no orc woman"));
                    if(woman!=null && !batherShot)
                    {
                        Vector3 seat=fort.transform.InverseTransformPoint(woman.transform.position);
                        batherShot=true;FortMod.Warp(fort.Point(seat.x,0.2f,seat.z-3f),0);Face(0,6);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(id+"-orc-bather");
                    }
                }
                else if(!stallShot && fort.Plan.MarketStalls!=null && fort.Plan.MarketStalls.Length>0)
                {
                    stallShot=true;var stall=fort.Plan.MarketStalls[0];
                    FortMod.Warp(fort.Point(stall.x+1.2f,0.2f,stall.z-3.4f),-15);Face(-15,6);
                    yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(id+"-market-stall");
                }
                if(fort.Plan.Buildings.Any(b=>b.Kind==FortLevel.HallKind))yield return VisitHalls(fort,location);
                // The review shots move the player; resume from the travel arrival point outside the walls.
                FortMod.Warp(fort.Point(fort.Arrival.x,0.2f,fort.Arrival.z),fort.ArrivalYaw);yield return new WaitForSecondsRealtime(0.5f);
                bool moatPlanned=fort.Plan.Cells.Contains(FortLevel.MoatCell);
                Vector3 arrival=fort.Point(fort.Arrival.x,1,fort.Arrival.z);
                Check(moatPlanned==(fort.MoatCells>0) && !fort.IsMoat(arrival) && (fort.GetComponentInChildren<FortMoatSwim>()!=null)==moatPlanned,
                    location.Name+" moat: "+fort.MoatCells+" water cells, arrival stays dry");
                if(moatPlanned)
                {
                    // Native outdoor swimming in the moat, and back on foot at the arrival point.
                    FortMod.Warp(fort.FirstMoatPoint()+Vector3.up*0.1f,0);
                    yield return new WaitForSecondsRealtime(1.2f);
                    // A terrain streaming hitch can delay the swim state; give it a few more frames.
                    // Counted in frames: a multi-second streaming frame must not use up the whole wait.
                    for(int frame=0;frame<300 && gm.PlayerMotor.OnExteriorWater!=PlayerMotor.OnExteriorWaterMethod.Swimming;frame++)yield return null;
                    bool swimming=gm.PlayerMotor.OnExteriorWater==PlayerMotor.OnExteriorWaterMethod.Swimming;
                    var probe=gm.PlayerObject.transform.position;
                    string swimState="moat="+fort.IsMoat(probe)+" swimTile="+fort.GetComponentInChildren<FortMoatSwim>().Tile+" dfuTile="+gm.StreamingWorld.PlayerTileMapIndex+
                        " pixel="+gm.PlayerGPS.CurrentMapPixel.X+","+gm.PlayerGPS.CurrentMapPixel.Y+" fort="+fort.MapPixel+" local="+fort.transform.InverseTransformPoint(probe).ToString("F1")+
                        " grounded="+gm.PlayerMotor.IsGrounded;
                    // Streaming can rebuild the fort's terrain under a swimmer; the water tile must come back.
                    var swim=fort.GetComponentInChildren<FortMoatSwim>();
                    if(swimming && swim.Active)
                    {
                        var tiles=fort.ExteriorTerrain.TileMap;int tile=swim.Tile;
                        tiles[tile]=new Color32(4,tiles[tile].g,tiles[tile].b,tiles[tile].a);
                        yield return new WaitForSecondsRealtime(0.4f);
                        Check(tiles[tile].r==0 && gm.PlayerMotor.OnExteriorWater==PlayerMotor.OnExteriorWaterMethod.Swimming,
                            location.Name+" moat water survives a terrain rebuild under the swimmer");
                    }
                    if(id==FortMod.CampaignFirstId+8)
                    { Face(0,10);yield return new WaitForEndOfFrame();Shot(id+"-"+location.Name.Replace(" Fort","").ToLowerInvariant()+"-swimming"); }
                    FortMod.Warp(fort.Point(fort.Arrival.x,0.2f,fort.Arrival.z),fort.ArrivalYaw);
                    yield return new WaitForSecondsRealtime(1.2f);
                    Check(swimming && gm.PlayerMotor.OnExteriorWater==PlayerMotor.OnExteriorWaterMethod.None && !fort.GetComponentInChildren<FortMoatSwim>().Active,
                        location.Name+" moat is swimmable and swimming ends on dry land (swam="+swimming+", on land="+gm.PlayerMotor.OnExteriorWater+
                        ", "+swimState+")");
                }
                if(!town)
                {
                    Check(fort.CellarDoor!=null,location.Name+" keep has a cellar entrance");
                    if(id==FortMod.CampaignFirstId && fort.CellarDoor!=null)
                    {
                        yield return ExerciseCellar(host,fort,location);
                        fort=host.GetLevel(id);
                        if(fort==null)continue;
                        // Resume the gate walk from the travel arrival point, outside the walls.
                        FortMod.Warp(fort.Point(fort.Arrival.x,0.2f,fort.Arrival.z),fort.ArrivalYaw);yield return new WaitForSecondsRealtime(0.5f);
                    }
                }
                gm.WeatherManager.SetWeather(WeatherType.Sunny);
                Vector3 direction=Quaternion.Euler(0,fort.ArrivalYaw,0)*Vector3.forward;
                if(town)
                {
                    // 0.9.0: town gates have a portcullis worked from a winch on the gatehouse roof, open by day.
                    bool night=DaggerfallUnity.Instance.WorldTime.Now.IsNight;
                    Check(fort.Gate!=null && fort.OuterHandle==null && fort.InnerHandle!=null && fort.InnerHandle.transform.localPosition.y>6 &&
                        Mathf.Abs(fort.Gate.Motion.State.Target-(night ? 0 : 4.2f))<0.01f &&
                        // 1.0.4: a dungeon spawn is a vanilla kind; Forts' own (soldiers, noble, hounds, prisoners, caged beasts) are not.
                        fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>e.GetComponent<FortSoldier>()==null && e.GetComponent<FortCaged>()==null && e.MobileUnit.Enemy.ID<1000)==0,
                        location.Name+" town portcullis follows the "+(night ? "night (closed)" : "day (open)")+", roof winch, no dungeon spawns (soldiers aside; gate "+(fort.Gate==null?"none":fort.Gate.Motion.State.Target.ToString("0.0"))+
                        ", spawns: "+string.Join(", ",fort.GetComponentsInChildren<DaggerfallEnemy>().Where(e=>e.GetComponent<FortSoldier>()==null && e.GetComponent<FortCaged>()==null && e.MobileUnit.Enemy.ID<1000).Select(e=>e.name).ToArray())+")");
                    float before=fort.Gate.Motion.State.Target;
                    Check(Activate(fort.InnerHandle,Quaternion.Euler(0,fort.ArrivalYaw,0)*Vector3.forward) && Mathf.Abs(fort.Gate.Motion.State.Target-before)>4,location.Name+" roof winch turns the portcullis");
                    fort.Gate.MoveTo(4.2f,100);yield return new WaitForSecondsRealtime(0.5f);
                }
                else
                {
                    // Fort Bodius adds a palisade garrison, coin heaps and treasure piles (checked by fortbodius); Sablemere its ossuary chest.
                    Check(fort.Gate!=null && (fort.Plan.Special=="Bodius" || fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>!e.name.Contains("ballista crew") && !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID) && e.GetComponent<FortCaged>()==null)>=fort.Plan.Enemies.Length &&
                        fort.GetComponentsInChildren<DaggerfallLoot>().Length>=3+(fort.OssuaryTreasure.HasValue?1:0)),location.Name+" has a portcullis and its own enemies and loot (1.0.4: at least the plan's; later features add hounds, archers, chests)");
                    BreakPlanks(fort,direction,location.Name);
                    Check(Activate(fort.OuterHandle,direction),location.Name+" outside winch works");
                    yield return new WaitForSecondsRealtime(3.05f);
                }
                yield return Walk(fort.Point(fort.Courtyard.x,.06f,fort.Courtyard.z),false);
                var foot=fort.Plan.RampartWalk[0];
                var deck=fort.Plan.RampartWalk[1];
                FortMod.Warp(fort.Point(foot.x,.18f,foot.z),0);
                yield return Walk(fort.Point(deck.x,deck.y+.06f,deck.z),false);
                Vector3 view=fort.transform.position-gm.PlayerObject.transform.position;
                Face(Mathf.Atan2(view.x,view.z)*Mathf.Rad2Deg,14);
                yield return new WaitForEndOfFrame();Shot(id+"-"+location.Name.Replace(" Fort","").ToLowerInvariant());
                var bank=fort.GetComponentsInChildren<Transform>().FirstOrDefault(t=>t.name=="Moat water");
                if(bank!=null)
                {
                    Vector3 look=fort.FirstMoatPoint()-gm.MainCamera.transform.position;
                    Face(Mathf.Atan2(look.x,look.z)*Mathf.Rad2Deg,Mathf.Clamp(Mathf.Atan2(-look.y,new Vector2(look.x,look.z).magnitude)*Mathf.Rad2Deg,0,40));
                    yield return new WaitForEndOfFrame();Shot(id+"-"+location.Name.Replace(" Fort","").ToLowerInvariant()+"-moat");
                }
                CheckStyleAndStoreys(fort,location);
                CheckGeneral(fort,location);
                if(!string.IsNullOrEmpty(fort.Plan.Special))yield return CheckSpecial(fort,location);
                if(!string.IsNullOrEmpty(fort.Plan.TowerStyle) || fort.Plan.KeepFloors>2)yield return ShowStyle(fort,location);
                var cluster=fort.Plan.Decorations.First(d=>d.Name.StartsWith("Dressing ") && !d.Name.EndsWith(" light")).Position;
                // Courtyard close-up of the first dressing cluster for visual review.
                Vector3 back=new Vector3(-cluster.x,0,-cluster.z).normalized*3.2f;
                FortMod.Warp(fort.Point(cluster.x+back.x,.2f,cluster.z+back.z),Mathf.Atan2(-back.x,-back.z)*Mathf.Rad2Deg);
                Face(Mathf.Atan2(-back.x,-back.z)*Mathf.Rad2Deg,8);
                yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();
                Shot(id+"-"+location.Name.Replace(" Fort","").ToLowerInvariant()+"-dressing");

                if(town)yield return VisitCampaignTown(fort,location);
            }
            // Soldier slots (0.7.0) took some DET residents; every remaining planned DET person must stand.
            // Garrisons in every town (0.9.0) took more DET resident slots; every remaining planned DET person must stand.
            Check(detPeople==detExpected && detPeople>0,detPeople+" of "+detExpected+" owner-chosen DET people stand in the campaign forts");
            Check(towns==expectTowns && dungeons==expectDungeons && designs.Count==expectTowns+expectDungeons,
                "all "+(expectTowns+expectDungeons)+" forts "+first+"-"+last+" streamed distinct AIVs, with "+expectTowns+" towns and "+expectDungeons+" dungeons");
        }

        // 0.8.0 looks: each styled tower is built in its style (ballista and stair towers stay square), and a taller keep
        // has one flight per storey, its roof at the top level and at least 1.9 m of headroom over every tread.
        static void CheckStyleAndStoreys(FortLevel fort,DFLocation location)
        {
            var names=fort.GetComponentsInChildren<Transform>(true).Select(t=>t.name).ToList();
            var towers=fort.Plan.Buildings.Where(b=>b.Kind>=30 && b.Kind<=34).ToList();
            int styled=towers.Count(t=>fort.StyleOf(t)!="Square");
            string style=fort.Plan.TowerStyle??"";
            var looks=towers.Select(t=>fort.StyleOf(t)).ToList();
            int drums=looks.Count(l=>l=="Round" || l=="Octagonal" || l=="RoundRoofed"),roofs=looks.Count(l=>l=="RoundRoofed"),
                machicolated=looks.Count(l=>l=="Machicolated"),hollow=looks.Count(l=>l=="RoundHollow")+(fort.KeepTower!=null ? 1 : 0);
            int donjon=fort.Plan.KeepStyle=="RoundDonjon" ? 1 : 0;
            Check((style=="" || style=="Square" || styled>0) && names.Count(n=>n=="Tower drum")==drums && names.Count(n=>n=="Tower roof")==roofs &&
                names.Count(n=>n=="Tower machicolation")==machicolated && fort.HollowSpecs.Count==hollow+donjon,
                location.Name+" builds "+styled+" of "+towers.Count+" towers as "+(style=="" ? "Square" : style)+" ("+drums+" drums, "+roofs+" roofed, "+machicolated+" machicolated, "+hollow+" enterable)");
            int floors=fort.KeepFloorCount;
            int flights=names.Count(n=>n=="Keep lower stair masonry 0" || n=="Keep upper stair masonry 0" || (n.StartsWith("Keep stair ") && n.EndsWith(" masonry 0")));
            int blocked=0;
            foreach(var tread in fort.GetComponentsInChildren<Collider>().Where(c=>(c.name.StartsWith("Keep ") || c.name.StartsWith("Tower ")) && c.name.Contains(" tread ")))
            {
                Vector3 at=new Vector3(tread.bounds.center.x,tread.bounds.max.y+0.05f,tread.bounds.center.z);
                RaycastHit hit;
                if(Physics.Raycast(at,Vector3.up,out hit,1.9f,~0,QueryTriggerInteraction.Ignore)){blocked++;Debug.Log("[Forts] No headroom over "+tread.name+": "+hit.collider.name);}
            }
            if(donjon==1){Check(blocked==0,location.Name+" round donjon and towers: "+blocked+" spiral treads without headroom");return;}
            Check(flights==floors && Mathf.Abs(fort.KeepTop.y-FortLevel.KeepLevel(floors))<0.01f && blocked==0,
                location.Name+" keep: "+floors+" storeys, "+flights+" flights, roof at "+fort.KeepTop.y.ToString("0.0")+" m, "+blocked+" treads without headroom");
        }
        // Review shots of a styled tower and of the top storey of a tall keep.
        static IEnumerator ShowStyle(FortLevel fort,DFLocation location)
        {
            string id=location.Name.Replace(" Fort","").ToLowerInvariant();
            var tower=fort.Plan.Buildings.FirstOrDefault(b=>b.Kind>=30 && b.Kind<=34 && fort.StyleOf(b)!="Square");
            if(tower!=null)
            {
                float S=fort.Plan.Cell;Vector3 c=new Vector3((tower.X+tower.Width/2f)*S-fort.Plan.Width*S/2,0,(tower.Z+tower.Depth/2f)*S-fort.Plan.Depth*S/2);
                // From the keep roof, which overlooks the curtain and every tower.
                Vector3 from=fort.KeepTop;float yaw=Mathf.Atan2(c.x-from.x,c.z-from.z)*Mathf.Rad2Deg;
                FortMod.Warp(fort.Point(from.x,from.y+0.2f,from.z),yaw);Face(yaw,6);
                yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-tower");
            }
            // Enterable towers: walk in at the doorway and up the spiral to the top deck.
            if(fort.HollowSpecs.Any(h=>h.Base==0))
            {
                var t=fort.HollowSpecs.First(h=>h.Base==0);float top=t.Levels[t.Levels.Length-1];
                Vector3 door=FortLevel.Around(t.Centre,t.Radius+2.5f,t.DoorAngle,0),inside=FortLevel.Around(t.Centre,t.Radius-FortLevel.HollowWall-FortLevel.SpiralWidth-0.9f,t.DoorAngle,0);
                FortMod.Warp(fort.Point(door.x,0.2f,door.z),90-t.DoorAngle+180);yield return new WaitForSecondsRealtime(0.4f);
                yield return WalkLocal(fort,inside,false);
                yield return WalkLocal(fort,fort.SpiralPoint(t,-15),false);
                float turned=0;
                for(turned=15;turned/360f*FortLevel.SpiralTurnHeight<top+0.01f;turned+=20)yield return WalkLocal(fort,fort.SpiralPoint(t,turned),false);
                Vector3 onTop=FortLevel.Around(t.Centre,t.Radius-FortLevel.HollowWall-FortLevel.SpiralWidth-0.8f,t.DoorAngle+40+top/FortLevel.SpiralTurnHeight*360f,top);
                yield return WalkLocal(fort,onTop,false);
                float feet=fort.transform.InverseTransformPoint(GameManager.Instance.PlayerController.bounds.min).y;
                Check(Mathf.Abs(feet-top)<0.5f,location.Name+" enterable tower: walked in and climbed the spiral stair to the top deck (feet "+feet.ToString("0.00")+" m, deck "+top.ToString("0.0")+" m)");
                Face(t.DoorAngle,10);yield return new WaitForSecondsRealtime(0.3f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-tower-top");
            }
            if(fort.KeepFloorCount>2)
            {
                Vector3 top=fort.KeepTop;FortMod.Warp(fort.Point(top.x,top.y+0.2f,top.z),45);Face(45,8);
                yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-keep-top");
            }
        }
        static IEnumerator WalkLocal(FortLevel fort,Vector3 local,bool stop) { return Walk(fort.Point(local.x,local.y,local.z),stop); }
        // 0.9.0 general checks: ladders stand inside the curtain, ring trims are closed from below, hollow storeys are decked
        // round the stair ring, and a wall walk that meets a keep face has a ladder up to the roof.
        static void CheckGeneral(FortLevel fort,DFLocation location)
        {
            var names=fort.GetComponentsInChildren<Transform>(true).Select(t=>t.name).ToList();
            int outside=fort.Ladders.Count(l=>{Vector3 p=fort.transform.InverseTransformPoint(l.transform.position)+l.transform.forward*0.75f;return !fort.InsideWalls(p) && fort.InsideWalls(fort.Courtyard);});
            Check(outside==0,location.Name+": "+fort.Ladders.Count+" tower ladders, none outside the walls");
            int soffits=names.Count(n=>n.EndsWith(" string course soffit"));
            Check(fort.HollowSpecs.Count+fort.Plan.Buildings.Count(b=>b.Kind>=30 && b.Kind<=34 && fort.StyleOf(b)!="Square" && fort.StyleOf(b)!="Machicolated")==0 || soffits>0,
                location.Name+": ring trims closed underneath ("+soffits+" soffits)");
            if(fort.HollowSpecs.Any(h=>h.Levels.Length>2))
                Check(names.Count(n=>n.Contains(" ring floor "))>0,location.Name+": hollow storeys decked round the stair ring");
            if(location.Name=="Applewick Fort")Check(fort.KeepLadder!=null,location.Name+": ladder from the north wall walk to the keep roof");
        }
        // The four special forts' own builds (FortSpecial.cs).
        static IEnumerator CheckSpecial(FortLevel fort,DFLocation location)
        {
            string id=location.Name.Replace(" Fort","").Replace("Fort ","").ToLowerInvariant();
            switch(fort.Plan.Special)
            {
                case "Bodius":
                {
                    int towers=fort.Plan.Buildings.Count(b=>b.Kind>=30 && b.Kind<=34);
                    Check(fort.Ballistas.Count==towers && fort.Ballistas.All(b=>b.CrewAlive),location.Name+": a crewed ballista on every one of its "+towers+" towers ("+fort.Ballistas.Count+")");
                    int people=fort.GetComponentsInChildren<DaggerfallBillboard>(true).Count(b=>b.name.Contains("prisoner"));
                    var yard=fort.GetComponentsInChildren<Collider>().Where(c=>System.Text.RegularExpressions.Regex.IsMatch(c.name,"^Prison cage 2[1-6] back$")).ToList();
                    Check(fort.Bridge!=null && fort.Cages.Count(c=>c!=null)>=5 && people==0 && yard.All(c=>c.bounds.size.y>=FortLevel.YardCageHeight-0.01f),
                        location.Name+": timber bridge, "+fort.Cages.Count(c=>c!=null)+" empty yard cages "+FortLevel.YardCageHeight+" m tall incl. the large pen");
                    Check(fort.BodiusBarracks!=null && fort.BodiusBarracks.GetComponentsInChildren<Transform>().Any(t=>t.name=="Barracks plank door") &&
                        fort.BodiusWarehouse!=null && fort.BodiusWarehouse.GetComponentsInChildren<Transform>().Any(t=>t.name.StartsWith("Warehouse")),
                        location.Name+": barracks (working door) by the south tower and a warehouse against the keep");
                    Check(fort.Throne!=null && fort.TreasurePiles.Count==2 && fort.Venerant!=null && Mathf.Abs(fort.transform.InverseTransformPoint(fort.Throne.transform.position).y-FortLevel.KeepLevel(1))<0.1f &&
                        fort.GetComponentsInChildren<Collider>().Count(c=>System.Text.RegularExpressions.Regex.IsMatch(c.name,"^Prison cage [1-4] back$"))==4,
                        location.Name+": keep prison of 4 cages, throne room above with throne, 2 treasure heaps and the kneeling woman");
                    var greatBed=fort.transform.Find("Warlord's great bed");
                    Check(fort.Companions.Count==8 &&   // 0.9.1 (owner): the seated companion 184/27 was removed
                         fort.Companions.All(c=>c.GetComponent<StaticNPC>()!=null) && greatBed!=null &&
                        Mathf.Abs(fort.transform.InverseTransformPoint(greatBed.position).y-FortLevel.KeepLevel(2))<1,
                        location.Name+": the warlord's chamber (second storey) has the great bed and his "+fort.Companions.Count+" companions (talkable, uncaged)");
                    var pens=fort.GetComponentsInChildren<Collider>().Where(c=>c.name.StartsWith("Prison cage ") && c.name.EndsWith(" back")).Select(c=>c.bounds.center).ToList();
                    Check(fort.Companions.All(c=>pens.All(b=>Vector3.Distance(b,c.transform.position)>4)),location.Name+": companions are kept apart from the cages");
                    if(fort.Throne!=null)
                    {
                        Vector3 at=fort.transform.InverseTransformPoint(fort.Throne.transform.position);FortMod.Warp(fort.Point(at.x-6.5f,at.y+0.2f,at.z),90);Face(90,4);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-throne-room");
                    }
                    foreach(var built in new[]{fort.BodiusBarracks,fort.BodiusWarehouse})
                    {
                        if(built==null)continue;
                        Vector3 at=fort.transform.InverseTransformPoint(built.position),toward=(new Vector3(-at.x,0,-at.z)).normalized;
                        float look=Mathf.Atan2(-toward.x,-toward.z)*Mathf.Rad2Deg;
                        FortMod.Warp(fort.Point(at.x+toward.x*9,0.2f,at.z+toward.z*9),look);Face(look,4);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-"+built.name.Replace("Bodius ",""));
                    }
                    var pen=fort.Cages.FirstOrDefault(c=>c!=null);
                    if(pen!=null)
                    {
                        Vector3 at=fort.transform.InverseTransformPoint(pen.position);FortMod.Warp(fort.Point(at.x-4.5f,0.2f,at.z),90);Face(90,8);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-pen");
                    }
                    var bed=fort.transform.Find("Warlord's great bed");
                    if(bed!=null)
                    {
                        Vector3 at=fort.transform.InverseTransformPoint(bed.position);FortMod.Warp(fort.Point(at.x-3.2f,0.2f,at.z-3.6f),40);Face(40,10);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-warlord-hall");
                    }
                    if(fort.Bridge!=null)
                    {
                        FortMod.Warp(fort.Point(fort.Arrival.x,0.6f,fort.Arrival.z),fort.ArrivalYaw);Face(fort.ArrivalYaw,4);
                        yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-bridge");
                    }
                    break;
                }
                case "MagesRetreat":
                {
                    int mages=fort.GetComponentsInChildren<StaticNPC>(true).Count(n=>n.Data.factionID==40);
                    var donjon=fort.HollowSpecs.FirstOrDefault(s=>s.Levels.Length==fort.KeepFloorCount+1);
                    Check(fort.Plan.KeepStyle=="RoundDonjon" && donjon!=null && mages>=fort.KeepFloorCount,
                        location.Name+": round donjon of "+fort.KeepFloorCount+" storeys with "+mages+" Mages Guild members");
                    if(donjon!=null)yield return ClimbSpiral(fort,location,donjon,id+"-donjon");
                    int guild=location.Exterior.Buildings.Count(b=>b.BuildingType==DFLocation.BuildingTypes.GuildHall && b.FactionId==40);
                    var alchemist=fort.transform.Find("Donjon laboratory mage");
                    Check(guild==1 && alchemist!=null && alchemist.GetComponent<StaticNPC>()!=null,location.Name+": a native Mages Guild hall in the town, DET alchemist in the laboratory");
                    if(fort.ArtHangings.Count>0)Check(fort.ArtHangings.Any(a=>a.Value=="mages_guild_symbol") && fort.ArtHangings.Count(a=>a.Value=="mages_banner")>0,location.Name+": guild emblem and banners hung ("+fort.ArtHangings.Count+")");
                    break;
                }
                case "Civita":
                {
                    var ground=Terrain.activeTerrains.OrderBy(t=>Vector3.Distance(t.transform.position+t.terrainData.size/2,fort.transform.position)).FirstOrDefault();
                    float plateau=fort.transform.position.y,valley=float.MaxValue;
                    if(ground!=null)
                        for(int a=0;a<360;a+=30)
                        {
                            Vector3 w=fort.transform.TransformPoint(FortLevel.Around(Vector3.zero,fort.MesaRadius+FortLevel.CliffBand+30,a,0));
                            valley=Mathf.Min(valley,ground.SampleHeight(w)+ground.transform.position.y);
                        }
                    Check(fort.MesaRadius>0 && plateau-valley>25,location.Name+": town on a mesa "+(plateau-valley).ToString("0")+" m above the valley");
                    Check(fort.Bridge!=null && fort.Bridge.childCount>20,location.Name+": long bridge to the west gate ("+(fort.Bridge!=null ? fort.Bridge.childCount : 0)+" pieces)");
                    Check(fort.transform.Find("Bell tower roof")!=null && fort.Bell!=null,location.Name+": bell tower beside the piazza with its hanging bell");
                    if(fort.Bell!=null)
                    {
                        int tolled=fort.Bell.Tolls;fort.Bell.Ring(2);yield return new WaitForSecondsRealtime(5.5f);
                        Check(fort.Bell.Tolls>=tolled+2,location.Name+": the bell swings and tolls ("+(fort.Bell.Tolls-tolled)+" strokes, sound "+(fort.Bell.Clip!=null ? "bundled" : "missing")+")");
                    }
                    Check(fort.ArtHangings.Count>0 && fort.ArtHangings.All(a=>a.Value=="vocco_banner"),location.Name+": "+fort.ArtHangings.Count+" banners in Vocco's colours");
                    Check(fort.CivitaArcTowers.Count==2 && fort.Spires.Count>=5 && fort.KeepTower!=null && fort.transform.Find("Lord's throne")!=null,
                        location.Name+": arced curtains with 2 new towers, "+fort.Spires.Count+" spire turrets, the keep's tall tower and the palace throne");
                    if(fort.KeepTower!=null)yield return ClimbSpiral(fort,location,fort.HollowSpecs.First(h=>h.Base>0),id+"-keep-tower");
                    // Walk from out on the bridge to the gate.
                    Vector3 outward=fort.Arrival-fort.Courtyard;outward.y=0;outward.Normalize();
                    Vector3 far=fort.Arrival+outward*60;float home=Mathf.Atan2(-outward.x,-outward.z)*Mathf.Rad2Deg;
                    // The bridge now runs at one grade: stand on its deck wherever that is out over the valley.
                    float deck=0.8f;RaycastHit onDeck;
                    if(Physics.Raycast(fort.Point(far.x,60,far.z),Vector3.down,out onDeck,200,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore))
                        deck=fort.transform.InverseTransformPoint(onDeck.point).y+0.2f;
                    FortMod.Warp(fort.Point(far.x,deck,far.z),home);yield return new WaitForSecondsRealtime(0.5f);
                    Face(home,2);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-bridge");
                    yield return Walk(fort.Point(fort.Arrival.x,0.3f,fort.Arrival.z),false);
                    Face(home+180,-6);yield return new WaitForSecondsRealtime(0.4f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-valley");
                    break;
                }
            }
        }
        static IEnumerator ClimbSpiral(FortLevel fort,DFLocation location,FortLevel.HollowSpec t,string id)
        {
            float top=t.Levels[t.Levels.Length-1];
            Vector3 door=FortLevel.Around(t.Centre,t.Radius+2.5f,t.DoorAngle,0),inside=FortLevel.Around(t.Centre,t.Radius-FortLevel.HollowWall-FortLevel.SpiralWidth-0.9f,t.DoorAngle,0);
            door.y+=t.Base;inside.y+=t.Base;
            FortMod.Warp(fort.Point(door.x,door.y+0.2f,door.z),90-t.DoorAngle+180);yield return new WaitForSecondsRealtime(0.4f);
            yield return WalkLocal(fort,inside,false);
            yield return WalkLocal(fort,fort.SpiralPoint(t,-15),false);
            for(float turned=15;turned/360f*FortLevel.SpiralTurnHeight<top+0.01f;turned+=20)yield return WalkLocal(fort,fort.SpiralPoint(t,turned),false);
            Vector3 onTop=FortLevel.Around(t.Centre,t.Radius-FortLevel.HollowWall-FortLevel.SpiralWidth-0.8f,t.DoorAngle+40+top/FortLevel.SpiralTurnHeight*360f,top+t.Base);
            yield return WalkLocal(fort,onTop,false);
            float feet=fort.transform.InverseTransformPoint(GameManager.Instance.PlayerController.bounds.min).y-t.Base;
            Check(Mathf.Abs(feet-top)<0.5f,location.Name+" "+id+": walked in and climbed the spiral stair to the top (feet "+feet.ToString("0.00")+" m, top "+top.ToString("0.0")+" m)");
            Face(t.DoorAngle,10);yield return new WaitForSecondsRealtime(0.3f);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-"+id+"-top");
        }
        static Vector3 Flat(Vector3 v) { v.y=0;return v; }
        // Benches beside a table run parallel to it, tables stand at counter height, keepers stand behind counters,
        // and path paving reaches down into the ground so its edges never show a gap.
        static void CheckFurniture(FortLevel fort,DFLocation location)
        {
            var all=fort.GetComponentsInChildren<MeshRenderer>(true).Where(r=>r.GetComponent<DaggerfallBillboard>()==null).ToArray();
            var tables=all.Where(r=>r.name.EndsWith(" table") || r.name=="Market counter").ToArray();
            int paired=0;string crossed="";
            foreach(var bench in all.Where(r=>r.name.EndsWith(" bench")))
            {
                // Same floor only: upstairs tables sit directly above the ground-floor mess.
                var table=tables.OrderBy(t=>(t.bounds.center-bench.bounds.center).magnitude).FirstOrDefault();
                if(table==null || (table.bounds.center-bench.bounds.center).magnitude>2.2f)continue;
                paired++;
                if((table.bounds.size.x>table.bounds.size.z)!=(bench.bounds.size.x>bench.bounds.size.z))
                    crossed+=" "+bench.name+" "+bench.bounds.size.ToString("F2")+" vs "+table.name+" "+table.bounds.size.ToString("F2")+";";
            }
            float tallest=tables.Length==0 ? 0 : tables.Max(t=>t.bounds.size.y);
            Check(crossed=="" && tallest<0.95f,location.Name+" "+paired+" benches run parallel to their tables; tallest table "+tallest.ToString("F2")+" m"+crossed);
            var people=fort.GetComponentsInChildren<StaticNPC>(true).Select(n=>n.transform.position).ToArray();
            var counters=tables.Where(t=>t.name=="Market counter").ToArray();
            Check(counters.All(c=>!people.Any(q=>q.x>c.bounds.min.x && q.x<c.bounds.max.x && q.z>c.bounds.min.z && q.z<c.bounds.max.z)),
                location.Name+" stall keepers stand behind their "+counters.Length+" counters");
            var paving=fort.transform.Find("Courtyard joined paving");
            Check(paving!=null && paving.GetComponent<MeshFilter>().sharedMesh.bounds.min.y<=0.07f-FortLevel.PavingDepth,
                location.Name+" paving edges are closed down into the ground");
        }
        static Vector3 KeepCentre(FortLevel fort)
        {
            var keep=fort.Plan.Buildings.First(b=>b.Kind==38);float S=fort.Plan.Cell;
            return new Vector3((keep.X+keep.Width/2f)*S-fort.Plan.Width*S/2,0,(keep.Z+keep.Depth/2f)*S-fort.Plan.Depth*S/2);
        }
        static IEnumerator ShowKeep(FortLevel fort,DFRegion.DungeonTypes theme)
        {
            var c=KeepCentre(fort);string name=fort.LocationId+"-"+theme.ToString().ToLowerInvariant();
            FortMod.Warp(fort.Point(c.x-1.5f,0.1f,c.z-4.2f),35);Face(35,12);
            yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(name+"-keep-ground");
            FortMod.Warp(fort.Point(c.x+0.4f,4.7f,c.z+2.6f),160);Face(160,16);
            yield return new WaitForSecondsRealtime(0.5f);yield return new WaitForEndOfFrame();Shot(name+"-keep-upper");
        }
        // Locked outside Steal mode, the wall lever swings the door open, and the open door closes by hand.
        static IEnumerator ExerciseGibbet(FortLevel fort,DFLocation location)
        {
            var gm=GameManager.Instance;
            var root=fort.transform.Find("Gibbet cage 1");
            var door=root.Find("Gibbet cage 1 door hinge/Gibbet cage 1 door").gameObject;
            var lever=fort.GetComponentsInChildren<Collider>().First(c=>c.name=="Gibbet cage 1 lever").gameObject;
            var mover=Mover(fort,"gibbet-cage-1");
            FortMod.Warp(root.position+Vector3.forward*2.2f+Vector3.up*0.1f,180);yield return new WaitForSecondsRealtime(0.4f);
            Vector3 closed=door.GetComponent<Collider>().bounds.center;
            bool hitDoor=Activate(door,Vector3.back);
            yield return new WaitForSecondsRealtime(1.5f);
            Check(hitDoor && gm.PlayerActivate.CurrentMode!=PlayerActivateModes.Steal && mover.Motion.State.Value==0,
                location.Name+" gibbet door is locked outside Steal mode");
            bool hitLever=Activate(lever,Vector3.back);
            yield return new WaitForSecondsRealtime(1.6f);
            float moved=Vector3.Distance(door.GetComponent<Collider>().bounds.center,closed);
            Check(hitLever && Mathf.Abs(mover.Motion.State.Value-1)<0.002f && moved>0.4f,location.Name+" wall lever swings the gibbet door open ("+moved.ToString("F2")+" m)");
            Vector3 look=root.position+Vector3.up*1.4f-gm.MainCamera.transform.position;
            Face(Mathf.Atan2(look.x,look.z)*Mathf.Rad2Deg,10);yield return new WaitForEndOfFrame();Shot(fort.LocationId+"-gibbet-open");
            Vector3 toward=Flat(door.GetComponent<Collider>().bounds.center-gm.PlayerObject.transform.position).normalized;
            bool hitOpen=Activate(door,toward);
            yield return new WaitForSecondsRealtime(1.6f);
            Check(hitOpen && mover.Motion.State.Value==0 && Vector3.Distance(door.GetComponent<Collider>().bounds.center,closed)<0.01f,
                location.Name+" open gibbet door closes by hand");
        }
        // Brackenford's enclosures: walk in through each archway; the barracks companion stands inside.
        static IEnumerator VisitHalls(FortLevel fort,DFLocation location)
        {
            float S=fort.Plan.Cell,hw=fort.Plan.Width*S/2,hd=fort.Plan.Depth*S/2;
            var npcs=fort.GetComponentsInChildren<StaticNPC>(true);
            foreach(var hall in fort.Plan.Buildings.Where(b=>b.Kind==FortLevel.HallKind))
            {
                float x=(hall.X+hall.Width/2f)*S-hw, south=hall.Z*S-hd;
                string name=fort.LocationId+"-"+hall.Use.ToLowerInvariant();
                FortMod.Warp(fort.Point(x,0.2f,south-3.2f),0);yield return new WaitForSecondsRealtime(0.4f);
                Face(0,-4);yield return new WaitForEndOfFrame();Shot(name+"-outside");
                yield return Walk(fort.Point(x,0.06f,south+3f),false);
                Face(0,10);yield return new WaitForSecondsRealtime(0.3f);yield return new WaitForEndOfFrame();Shot(name+"-inside");
                var rect=new Rect(hall.X*S-hw,hall.Z*S-hd,hall.Width*S,hall.Depth*S);
                System.Func<Vector3,bool> within=w=>{var q=fort.transform.InverseTransformPoint(w);return rect.Contains(new Vector2(q.x,q.z));};
                // In towns a Daggerfall soldier may stand in the companion's slot (0.7.0).
                int inside=npcs.Count(n=>within(n.transform.position))+fort.Soldiers.Count(s=>s!=null && within(s.Home));
                Check(hall.Use!="Barracks" || inside==1,location.Name+" "+hall.Use+" hall is enterable"+(hall.Use=="Barracks" ? " and its companion is inside" : ""));
            }
        }

        static void EnsureDaylight()
        {
            var time=DaggerfallUnity.Instance.WorldTime.Now;
            if(time.Hour<9 || time.Hour>16)
                time.RaiseTime((12-time.Hour+24)%24*3600);
        }

        static int[] CountQuestMarkers(DFLocation location)
        {
            int spawn=0,item=0;
            foreach(var block in location.Dungeon.Blocks)
            {
                var data=DaggerfallUnity.Instance.ContentReader.BlockFileReader.GetBlock(block.BlockName);
                foreach(var group in data.RdbBlock.ObjectRootList)
                    if(group.RdbObjects!=null)
                        foreach(var obj in group.RdbObjects)
                            if(obj.Type==DFBlock.RdbResourceTypes.Flat && obj.Resources.FlatResource.TextureArchive==199)
                            {
                                if(obj.Resources.FlatResource.TextureRecord==11)spawn++;
                                else if(obj.Resources.FlatResource.TextureRecord==18)item++;
                            }
            }
            return new[]{spawn,item};
        }
        // Native door hit test and transition, as PlayerActivate does for a DungeonEntrance door, then the native exit.
        static IEnumerator ExerciseCellar(FortMod host,FortLevel fort,DFLocation location)
        {
            var gm=GameManager.Instance;var enterExit=gm.PlayerEnterExit;
            var hatch=fort.CellarDoor.GetComponent<Collider>().bounds.center;
            FortMod.Warp(hatch+Vector3.back*1.4f-Vector3.up*0.1f,0);
            RaycastHit hit;Physics.SyncTransforms();
            bool hitDoor=Physics.Raycast(hatch+Vector3.up*1.2f,Vector3.down,out hit,2,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) && hit.transform==fort.CellarDoor.transform;
            Transform owner;StaticDoor door=new StaticDoor();
            var doors=hitDoor ? gm.PlayerActivate.GetDoors(hit.transform,out owner) : null;
            Check(doors!=null && doors.HasHit(hit.point,out door) && door.doorType==DoorTypes.DungeonEntrance,location.Name+" cellar trapdoor is a native dungeon entrance");
            if(doors==null)yield break;
            Face(0,38);yield return new WaitForEndOfFrame();Shot(FortMod.CampaignFirstId+"-cellar-trapdoor");
            enterExit.TransitionDungeonInterior(doors.transform,door,gm.PlayerGPS.CurrentLocation,false);
            yield return Wait(host);yield return new WaitForSecondsRealtime(1);
            Check(enterExit.IsPlayerInsideDungeon && enterExit.Dungeon!=null && enterExit.Dungeon.Summary.LocationData.Exterior.RecordElement.Header.LocationId==location.Exterior.RecordElement.Header.LocationId &&
                enterExit.Dungeon.GetComponentsInChildren<DaggerfallRDBBlock>().Length==8,location.Name+" cellar leads into its eight-block dungeon");
            yield return new WaitForEndOfFrame();Shot(FortMod.CampaignFirstId+"-cellar-dungeon");
            enterExit.TransitionDungeonExterior(false);
            yield return Wait(host);yield return new WaitForSecondsRealtime(1);
            var back=host.GetLevel(FortMod.FortKey(location.Exterior.RecordElement.Header.LocationId));
            float distance=back!=null && back.CellarDoor!=null ? Vector3.Distance(gm.PlayerObject.transform.position,back.CellarDoor.transform.position) : 999;
            Check(!enterExit.IsPlayerInside && distance<3,location.Name+" dungeon exit returns beside the cellar trapdoor ("+distance.ToString("F2")+" m)");
        }
        static IEnumerator VisitCampaignTown(FortLevel fort,DFLocation location)
        {
            var gm=GameManager.Instance;
            var root=fort.transform.parent;
            var directory=root.GetComponent<BuildingDirectory>();
            var doors=root.GetComponentInChildren<DaggerfallStaticDoors>();
            Check(doors!=null && directory.BuildingCount>=6 &&
                doors.Doors.Select(d=>d.buildingKey).Distinct().Count()==directory.BuildingCount,
                location.Name+" has a native door for every listed building");
            if(doors==null)yield break;
            var services=new[]{DFLocation.BuildingTypes.Tavern,DFLocation.BuildingTypes.GeneralStore,DFLocation.BuildingTypes.Temple};
            foreach(var type in services)
            {
                var buildings=directory.GetBuildingsOfType(type);
                if(type==DFLocation.BuildingTypes.Temple && buildings.Count==0)continue;
                Check(buildings.Count==1,location.Name+" has one "+type);
                if(buildings.Count!=1)continue;
                int key=buildings[0].buildingKey;
                int index=Array.FindIndex(doors.Doors,d=>d.buildingKey==key);
                if(index<0)continue;
                var centre=doors.GetDoorPosition(index);
                var normal=doors.GetDoorNormal(index);
                Vector3 near=centre+normal*1.35f;
                near.y=fort.transform.position.y+.06f;
                FortMod.Warp(near,Mathf.Atan2(-normal.x,-normal.z)*Mathf.Rad2Deg);
                RaycastHit hit;
                StaticDoor hitDoor;
                Check(Physics.Raycast(centre+normal*1.35f,-normal,out hit,1.6f,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) &&
                    doors.HasHit(hit.point,out hitDoor) && hitDoor.buildingKey==key,location.Name+" physical "+type+" door is accessible"+(hit.collider!=null ? " (ray hit "+hit.collider.name+")" : " (ray hit nothing)"));
                gm.PlayerGPS.DiscoverBuilding(key);
                typeof(PlayerActivate).GetMethod("TransitionInterior",BindingFlags.Instance|BindingFlags.NonPublic)
                    .Invoke(gm.PlayerActivate,new object[]{doors.transform,doors.Doors[index],false});
                yield return Wait(fort.Host);
                bool inside=gm.PlayerEnterExit.IsPlayerInsideBuilding;
                Check(inside && gm.PlayerEnterExit.BuildingType==type &&
                    gm.PlayerEnterExit.Interior.GetComponentsInChildren<StaticNPC>().Length>0,
                    location.Name+" enters a furnished native "+type+" with staff");
                if(!inside)continue;
                if(type==DFLocation.BuildingTypes.GeneralStore)
                {
                    var shelf=gm.PlayerEnterExit.Interior.GetComponentsInChildren<DaggerfallLoot>()
                        .FirstOrDefault(l=>l.ContainerType==LootContainerTypes.ShopShelves);
                    if(shelf!=null)shelf.StockShopShelf(gm.PlayerEnterExit.BuildingDiscoveryData);
                    Check(gm.PlayerEnterExit.IsPlayerInsideOpenShop && shelf!=null && shelf.Items.Count>0,
                        location.Name+" store stocks native goods");
                }
                gm.PlayerEnterExit.TransitionExterior();
                yield return Wait(fort.Host);
                Check(!gm.PlayerEnterExit.IsPlayerInside && gm.PlayerGPS.CurrentLocation.Name==location.Name,
                    location.Name+" exits its "+type+" into the fort");
            }
        }
    }
}
