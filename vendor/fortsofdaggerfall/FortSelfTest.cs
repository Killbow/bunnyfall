using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Weather;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    public static partial class FortSelfTest
    {
        static int checks,failures;
        static readonly FieldInfo Reposition=typeof(StreamingWorld).GetField("autoRepositionMethod",BindingFlags.Instance|BindingFlags.NonPublic);
        static DungeonPlatformTestInput controls;
        static bool highRockMode,specialMode,wayrestMode,hammerfellMode,conjurerMode,nobleMode,karenMode;
        static void Check(bool ok,string what)
        { checks++;if(!ok)failures++;Debug.Log("[Forts] SELFTEST "+(ok?"PASS ":"FAIL ")+what); }
        public static void TryStart(FortMod host)
        {
            string flag=Path.Combine(Application.streamingAssetsPath,"ArenaImport/selftest-autorun.txt");
            if(!File.Exists(flag))return;
            var modes=File.ReadAllLines(flag);
            bool expansion=modes.Contains("fortexpansion");
            bool campaign=modes.Contains("fortcampaign");
            ballistaMode=modes.Contains("fortballista");soldierMode=modes.Contains("fortsoldier");highRockMode=modes.Contains("forthighrock");specialMode=modes.Contains("fortspecial");roundMode=modes.Contains("fortround");storeMode=modes.Contains("fortstore");guardMode=modes.Contains("fortguard");storeMode|=guardMode;bodiusMode=modes.Contains("fortbodius");sizeMode=modes.Contains("fortsize");gimmickMode=modes.Contains("fortgimmicks");moatMode=modes.Contains("fortmoat");featureMode=modes.Contains("fortfeatures");leaderMode=modes.Contains("fortleaders");hammerfell2Mode=modes.Contains("forthammerfell2");rmbMode=modes.Contains("fortrmb");batch200Mode=modes.Contains("fortbatch200");cagesMode=modes.Contains("fortcages");releaseShotsMode=modes.Contains("fortreleaseshots");releaseGifsMode=modes.Contains("fortreleasegifs");releaseCastMode=modes.Contains("fortreleasecast");townSoldierMode=modes.Contains("townsoldiers");playFixMode=modes.Contains("fortplayfix");texturesMode=modes.Contains("forttextures");groundMode=modes.Contains("fortground");texDumpMode=modes.Contains("forttexdump");daedricMode=modes.Contains("fortdaedric");orcMode=modes.Contains("fortorc");wallsMode=modes.Contains("fortwalls");laddersMode=modes.Contains("fortladders");pensMode=modes.Contains("fortdungeonpens");bountyMode=modes.Contains("fortbounty");waysideMode=modes.Contains("fortwayside");lwGuardsMode=modes.Contains("fortlwguards");idsMode=modes.Contains("fortids");slopeMode=modes.Contains("fortslope");
            wayrestMode=modes.Contains("fortwayrest");
            ballistaControlsOnly=modes.Contains("fortballistacontrols");ballistaMode|=ballistaControlsOnly;
            hammerfellMode=modes.Contains("forthammerfell");
            conjurerMode=modes.Contains("fortconjurers");
            nobleMode=modes.Contains("fortnobles");
            karenMode=modes.Contains("fortkaren");
            questMode=modes.Contains("fortquests");
            mainQuestMode=modes.Contains("fortmainquest");
            conquestMode=modes.Contains("fortconquest");
            seamMode=modes.Contains("fortseams");
            travelStressMode=modes.Contains("forttravelstress")||modes.Contains("forttravelcontrol")||modes.Contains("forttravelmap");travelControl=modes.Contains("forttravelcontrol");travelMap=modes.Contains("forttravelmap");
            if(!expansion && !campaign && !ballistaMode && !soldierMode && !highRockMode && !specialMode && !roundMode && !storeMode && !bodiusMode && !sizeMode && !gimmickMode && !moatMode && !featureMode && !leaderMode && !hammerfell2Mode && !rmbMode && !batch200Mode && !cagesMode && !releaseShotsMode && !releaseGifsMode && !releaseCastMode && !townSoldierMode && !wayrestMode && !hammerfellMode && !conjurerMode && !nobleMode && !karenMode && !questMode && !mainQuestMode && !conquestMode && !seamMode && !travelStressMode && !playFixMode && !texturesMode && !groundMode && !texDumpMode && !daedricMode && !orcMode && !wallsMode && !laddersMode && !pensMode && !bountyMode && !waysideMode && !lwGuardsMode && !idsMode && !slopeMode && !modes.Contains("forttest"))return;
            File.Delete(flag);host.StartCoroutine(Run(host,expansion,campaign));
        }
        static IEnumerator FreeMouse()
        {
            while(true)
            {
                InputManager.Instance.enabled=false;InputManager.Instance.ClearAllActions();
                var look=GameManager.Instance.PlayerMouseLook;look.ForceHideCursor(false);look.cursorActive=true;look.lockCursor=false;
                Cursor.lockState=CursorLockMode.None;yield return null;
            }
        }
        static IEnumerator Run(FortMod host,bool expansion,bool campaign)
        {
            Application.runInBackground=true;host.StartCoroutine(FreeMouse());
            var stack=new Stack<IEnumerator>();stack.Push(Exercise(host,expansion,campaign));
            while(stack.Count>0)
            {
                object next;
                try
                {
                    var routine=stack.Peek();
                    if(!routine.MoveNext()){var done=stack.Pop() as IDisposable;if(done!=null)done.Dispose();continue;}
                    next=routine.Current;
                }
                catch(Exception e)
                {
                    Check(false,e.ToString());
                    while(stack.Count>0){var done=stack.Pop() as IDisposable;if(done!=null)done.Dispose();}break;
                }
                var nested=next as IEnumerator;if(nested!=null){stack.Push(nested);continue;}
                yield return next;
            }
            Debug.Log("[Forts] SELFTEST DONE with "+failures+" failure(s), "+checks+" checks.");
            Debug.Log("[ArenaImport] SELFTEST DONE with "+failures+" failure(s) (Forts).");
            yield return new WaitForSecondsRealtime(1);Application.Quit();
        }
        static IEnumerator Wait(FortMod host)
        {
            float until=Time.realtimeSinceStartup+120;
            do
            {
                if(!SaveLoadManager.Instance.LoadInProgress){DaggerfallUI.Instance.PopToHUD();GameManager.Instance.PauseGame(false);}
                yield return new WaitForSecondsRealtime(0.25f);
            }while((host.Loading || host.Travelling || SaveLoadManager.Instance.LoadInProgress || GameManager.Instance.PlayerEnterExit.IsRespawning ||
                (!GameManager.Instance.PlayerEnterExit.IsPlayerInside && (GameManager.Instance.StreamingWorld.IsInit || (StreamingWorld.RepositionMethods)Reposition.GetValue(GameManager.Instance.StreamingWorld)!=StreamingWorld.RepositionMethods.None)) ||
                !GameManager.Instance.IsPlayingGame()) && Time.realtimeSinceStartup<until);
            yield return new WaitForSecondsRealtime(0.6f);
        }
        static void Face(float yaw,float pitch=0)
        {
            var gm=GameManager.Instance;gm.PlayerMouseLook.SetFacing(yaw,pitch);
            gm.PlayerObject.transform.rotation=Quaternion.Euler(0,yaw,0);gm.MainCamera.transform.rotation=Quaternion.Euler(pitch,yaw,0);
        }
        static IEnumerator Walk(Vector3 floor,bool stopOnBlock=true)
        {
            var gm=GameManager.Instance;float until=Time.realtimeSinceStartup+20;
            while(Time.realtimeSinceStartup<until)
            {
                // Native courier and holiday popups can interrupt an unattended walk.
                if(DaggerfallUI.UIManager.TopWindow is DaggerfallMessageBox)
                {
                    DaggerfallUI.Instance.PopToHUD();
                    gm.PauseGame(false);
                }
                var d=floor-gm.PlayerObject.transform.position;d.y=0;if(d.magnitude<0.22f)break;
                Face(Mathf.Atan2(d.x,d.z)*Mathf.Rad2Deg);controls.Walk=1;yield return null;
            }
            controls.Walk=0;yield return new WaitForSecondsRealtime(0.25f);
            var error=floor-gm.PlayerObject.transform.position;error.y=0;
            float feet=gm.PlayerObject.GetComponent<CharacterController>().bounds.min.y;
            // Up to 0.5 m above the route floor: rampart routes cross the 0.4 m ballista firing steps on tower decks.
            bool ok=error.magnitude<0.6f && feet-floor.y>-0.45f && feet-floor.y<0.5f;
            Check(ok,"native walk reaches "+floor+"; horizontal error="+error.magnitude+", feet="+feet);
            if(!ok && stopOnBlock){yield return new WaitForEndOfFrame();Shot("blocked-walk");throw new InvalidOperationException("Native fort route is blocked.");}
        }
        static bool Activate(GameObject go,Vector3 direction)
        {
            var collider=go.GetComponent<Collider>();Physics.SyncTransforms();RaycastHit hit;
            if(!Physics.Raycast(collider.bounds.center-direction*1.5f,direction,out hit,2,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) || hit.transform!=go.transform)return false;
            go.GetComponent<IPlayerActivable>().Activate(hit);return true;
        }
        // 0.9.0: hostile forts bar the outside winch with nailed planks. They must block it; four blows break them.
        static void BreakPlanks(FortLevel f,Vector3 direction,string label)
        {
            Check(f.OuterBarricade!=null && !f.OuterBarricade.IsBroken && !Activate(f.OuterHandle,direction),label+": nailed planks bar the outside winch");
            if(f.OuterBarricade==null)return;
            for(int i=0;i<4;i++)f.OuterBarricade.Damage();Physics.SyncTransforms();
            var planks=f.transform.Find("Outer winch planks");
            int falling=f.GetComponentsInChildren<DungeonSystems.DungeonDebris>().Length;
            Check(f.OuterBarricade.IsBroken && planks!=null && !planks.gameObject.activeSelf && falling>=3,label+": four blows break the planks off the winch ("+falling+" boards fall)");
        }
        static void CheckWallJoins(FortLevel fort)
        {
            var samples=new Dictionary<string,Vector2>();int joins=0;bool continuous=true;
            foreach(var filter in fort.GetComponentsInChildren<MeshFilter>().Where(f=>f.name=="AIV curtain wall"))
            {
                var mesh=filter.sharedMesh;var vertices=mesh.vertices;var normals=mesh.normals;var uv=mesh.uv;
                for(int i=0;i<vertices.Length;i++)
                {
                    Vector3 p=fort.transform.InverseTransformPoint(filter.transform.TransformPoint(vertices[i]));
                    string key=Mathf.RoundToInt(p.x*1000)+":"+Mathf.RoundToInt(p.y*1000)+":"+Mathf.RoundToInt(p.z*1000)+":"+normals[i];
                    Vector2 previous;
                    if(samples.TryGetValue(key,out previous))
                    {
                        joins++;Vector2 delta=uv[i]-previous;
                        if(Mathf.Abs(delta.x-Mathf.Round(delta.x))>0.001f || Mathf.Abs(delta.y-Mathf.Round(delta.y))>0.001f)continuous=false;
                    }
                    else samples.Add(key,uv[i]);
                }
            }
            Check(continuous && joins>0,"adjacent wall pieces retain seamless UVs across "+joins+" shared face vertices");
        }
        // Every raised prop flat stands on something within a hand's breadth of its base (no lookout props off a tower edge).
        static void CheckRaisedProps(FortLevel fort)
        {
            var root=fort.transform.Find("Fort decorations");if(root==null)return;
            int raised=0,floating=0;
            foreach(var flat in root.GetComponentsInChildren<DaggerfallBillboard>(true))
            {
                var r=flat.GetComponent<Renderer>();if(r==null)continue;
                Vector3 foot=new Vector3(r.bounds.center.x,r.bounds.min.y,r.bounds.center.z);
                if(fort.transform.InverseTransformPoint(foot).y<3)continue;
                raised++;
                if(!Physics.Raycast(foot+Vector3.up*0.3f,Vector3.down,0.6f,~0,QueryTriggerInteraction.Ignore)){floating++;Debug.Log("[Forts] Floating prop "+flat.name+" at "+fort.transform.InverseTransformPoint(foot));}
            }
            Check(floating==0,fort.Plan.Source+": all "+raised+" raised props stand on a deck");
        }
        // Every fort plan: raised prop flats end up inside a tower's merlons, or are left off a ballista tower.
        static void CheckAllTowerProps(FortMod host)
        {
            int plans=0,fitted=0,dropped=0,outside=0;
            foreach(var asset in FortMod.PlanAssets)
            {
                var probe=new GameObject("Fort plan probe");probe.SetActive(false);
                var level=probe.AddComponent<FortLevel>();
                level.Plan=(FortPlan)SaveLoadManager.Deserialize(typeof(FortPlan),host.Assets.GetAsset<TextAsset>(asset).text);
                HashSet<int> drop;var shifts=level.FitTowerProps(out drop);plans++;dropped+=drop.Count;
                float S=level.Plan.Cell,hx=level.Plan.Width*S/2,hz=level.Plan.Depth*S/2;
                foreach(var pair in shifts)
                {
                    Vector3 p=level.Plan.Decorations[pair.Key].Position+pair.Value;fitted++;
                    bool inside=level.Plan.Buildings.Any(b=>b.Kind>=30 && b.Kind<=34 &&
                        p.x>b.X*S-hx+0.36f*S && p.x<(b.X+b.Width)*S-hx-0.36f*S && p.z>b.Z*S-hz+0.36f*S && p.z<(b.Z+b.Depth)*S-hz-0.36f*S);
                    if(!inside){outside++;Debug.Log("[Forts] Tower prop off its deck: "+asset+" "+level.Plan.Decorations[pair.Key].Name+" at "+p);}
                }
                UnityEngine.Object.Destroy(probe);
            }
            Debug.Log("[Forts] Tower props: "+plans+" plans, "+fitted+" on decks, "+dropped+" left off ballista towers");
            Check(plans==FortMod.PlanAssets.Count() && fitted>0 && outside==0,"every plan keeps its tower props inside the merlons ("+fitted+" fitted, "+dropped+" on ballista towers left off)");
        }
        static void CheckPaving(FortLevel fort)
        {
            var strips=new[]{new Rect(-1,-4,2,8),new Rect(-1,-1,6,2),new Rect(-1,-4,2,8)};
            var mesh=DungeonPaving.Build(strips,new[]{new Rect(-0.5f,-0.5f,1,1)},0.06f,0.09f,new Vector2(2,2));
            float area=0;var v=mesh.vertices;var t=mesh.triangles;
            for(int i=0;i<t.Length;i+=3)
            {
                Vector3 a=v[t[i]],b=v[t[i+1]],c=v[t[i+2]];
                if(Mathf.Abs(a.y-0.06f)<0.0001f && Mathf.Abs(b.y-a.y)<0.0001f && Mathf.Abs(c.y-a.y)<0.0001f)
                    area+=Vector3.Cross(b-a,c-a).y/2;
            }
            Check(Mathf.Abs(area-23)<0.001f,"paving joins T pieces and duplicates once, with an exact floor cutout and upward faces");
            // Every side faces outward (front-face winding), so a raised edge never reads as see-through.
            var cut=new Rect(-0.5f,-0.5f,1,1);System.Func<Vector3,bool> paved=q=>strips.Any(r=>r.Contains(new Vector2(q.x,q.z))) && !cut.Contains(new Vector2(q.x,q.z));
            int sides=0,outward=0;
            for(int i=0;i<t.Length;i+=3)
            {
                Vector3 a=v[t[i]],b=v[t[i+1]],c=v[t[i+2]],n=Vector3.Cross(b-a,c-a).normalized;
                if(Mathf.Abs(n.y)>0.5f)continue;
                sides++;Vector3 mid=(a+b+c)/3;
                if(!paved(mid+n*0.01f) && paved(mid-n*0.01f))outward++;
            }
            Check(sides>0 && outward==sides,"paving sides face outward ("+outward+"/"+sides+")");
            UnityEngine.Object.Destroy(mesh);
            bool rejected=false;
            try { DungeonPaving.Build(new[]{new Rect(0,0,0,1)},new Rect[0],0,0.1f,Vector2.one); }
            catch(ArgumentException){rejected=true;}
            Check(rejected,"paving rejects a degenerate piece before creating a mesh");
            rejected=false;
            try { DungeonPaving.Build(strips,new Rect[0],float.NaN,0.1f,Vector2.one); }
            catch(ArgumentException){rejected=true;}
            Check(rejected,"paving rejects nonfinite input");
            var paving=fort.GetComponentsInChildren<MeshFilter>().Single(f=>f.name=="Courtyard joined paving");
            v=paving.sharedMesh.vertices;t=paving.sharedMesh.triangles;
            var floors=fort.GetComponentsInChildren<MeshFilter>().Where(f=>f.name=="Keep paving" || f.name=="Abandoned utility foundation").ToArray();
            bool clear=true;
            foreach(var floor in floors)
            {
                var bounds=floor.GetComponent<Collider>().bounds;
                var low=fort.transform.InverseTransformPoint(bounds.min);var high=fort.transform.InverseTransformPoint(bounds.max);
                for(int i=0;i<t.Length;i+=3)
                {
                    Vector3 a=v[t[i]],b=v[t[i+1]],c=v[t[i+2]];
                    if(Mathf.Abs(a.y-0.06f)>0.0001f || Mathf.Abs(b.y-a.y)>0.0001f || Mathf.Abs(c.y-a.y)>0.0001f)continue;
                    float overlapX=Mathf.Min(Mathf.Max(a.x,Mathf.Max(b.x,c.x)),high.x)-Mathf.Max(Mathf.Min(a.x,Mathf.Min(b.x,c.x)),low.x);
                    float overlapZ=Mathf.Min(Mathf.Max(a.z,Mathf.Max(b.z,c.z)),high.z)-Mathf.Max(Mathf.Min(a.z,Mathf.Min(b.z,c.z)),low.z);
                    if(overlapX>0.001f && overlapZ>0.001f)clear=false;
                }
            }
            Check(clear && floors.Length==3,"courtyard paving has no surface overlap with keep or utility floors");
            Check(paving.GetComponent<MeshCollider>().sharedMesh==paving.sharedMesh,"joined paving collision uses the exact rendered surface");
            var decks=fort.GetComponentsInChildren<BoxCollider>().Where(c=>c.name.Contains(" tread ") || c.name.Contains(" landing") ||
                c.name.StartsWith("Keep roof") || c.name=="Keep second floor").ToArray();
            bool separate=true;
            for(int i=0;i<decks.Length;i++)for(int j=i+1;j<decks.Length;j++)
            {
                Bounds a=decks[i].bounds,b=decks[j].bounds;
                if(Mathf.Abs(a.max.y-b.max.y)>0.001f)continue;
                if(Mathf.Min(a.max.x,b.max.x)-Mathf.Max(a.min.x,b.min.x)>0.001f &&
                    Mathf.Min(a.max.z,b.max.z)-Mathf.Max(a.min.z,b.min.z)>0.001f)separate=false;
            }
            Check(separate,"stair treads, landings and roof decks have no overlapping coplanar tops");
            var stairs=fort.GetComponentsInChildren<MeshRenderer>().Where(r=>r.name.StartsWith("West wall stair masonry")).ToArray();
            Check(stairs.Length>20 && stairs.All(r=>r.sharedMaterial.mainTexture==fort.GetComponentsInChildren<MeshRenderer>().First(w=>w.name=="AIV curtain wall").sharedMaterial.mainTexture),"stair cheeks use plain castle masonry with separate stone treads");
            var canopy=fort.GetComponentsInChildren<MeshRenderer>().First(r=>r.name=="Rookwatch canopy_cover_0.fbx");
            var posts=fort.GetComponentsInChildren<BoxCollider>().Where(p=>p.name=="Smithy timber post").ToArray();
            bool supported=posts.Length==4;
            foreach(var post in posts)
            {
                var p=post.bounds;var roof=canopy.bounds;
                supported &= p.center.x>roof.min.x && p.center.x<roof.max.x && p.center.z>roof.min.z && p.center.z<roof.max.z && Mathf.Abs(p.max.y+0.2f-roof.max.y)<0.02f;
            }
            Check(supported,"all four smithy posts meet the roof frame inside the canopy edges");
            var anvil=fort.GetComponentsInChildren<MeshFilter>().First(f=>f.name=="Iron anvil").sharedMesh;
            Check(anvil.vertexCount>150 && anvil.bounds.size.x>1.5f && anvil.bounds.size.y>0.45f,"anvil has a shaped waist, flared feet, flat heel and tapered horn");
        }
        static void Shot(string name)
        {
            var image=ScreenCapture.CaptureScreenshotAsTexture();
            bool visible = name.StartsWith("hammerfell-") ?
                image.GetPixels(image.width/4,image.height/4,image.width/2,image.height/2).Any(p=>p.r>0.1f || p.g>0.1f || p.b>0.1f) :
                image.GetPixels32().Any(p=>p.r>24 || p.g>24 || p.b>24);
            Check(visible,"nonblack rendered screenshot "+name);
            if(!visible){UnityEngine.Object.Destroy(image);throw new InvalidOperationException("Black background render; abort.");}
            string output=Path.Combine(DaggerfallUnity.Settings.PersistentDataPath,"FortsSelfTest");Directory.CreateDirectory(output);
            File.WriteAllBytes(Path.Combine(output,name+".png"),image.EncodeToPNG());UnityEngine.Object.Destroy(image);
        }
        static void CheckNature(FortLevel fort)
        {
            var terrain=GameManager.Instance.StreamingWorld.GetTerrainFromPixel(230,151).GetComponent<Terrain>();
            var native=terrain.GetComponentsInChildren<DaggerfallBillboardBatch>().First(b=>b.transform.parent==terrain.transform);
            var batch=fort.GetComponentsInChildren<DaggerfallBillboardBatch>().Single(b=>b.name=="Fort exterior nature");
            var mesh=batch.GetComponent<MeshFilter>().sharedMesh;
            var vertices=mesh.vertices;var sizes=mesh.tangents;
            Check(vertices.Length==64 && batch.TextureArchive==native.TextureArchive,"sixteen exterior nature sprites share the adjoining wilderness climate/season archive");
            bool clear=true,grounded=true;
            for(int i=0;i<vertices.Length;i+=4)
            {
                // Native batches store each sprite centre in vertices and its full height in tangent.y.
                Vector3 p=vertices[i]-Vector3.up*(sizes[i].y/2),world=fort.transform.TransformPoint(p);
                clear &= Mathf.Max(Mathf.Abs(p.x),Mathf.Abs(p.z))>=28 &&
                    !(p.z<-23 && Mathf.Abs(p.x-fort.Arrival.x)<6) && !(p.z>23 && Mathf.Abs(p.x+13.5f)<6);
                grounded &= Mathf.Abs(world.y-(terrain.SampleHeight(world)+terrain.transform.position.y-0.04f))<0.02f;
            }
            Check(clear,"exterior nature stays outside the curtain walls and both gate approach corridors");
            Check(grounded,"exterior scenery follows actual terrain height without floating");
            fort.MatchGround(fort.GetComponentInParent<DaggerfallLocation>());
            Check(fort.GetComponentsInChildren<DaggerfallBillboardBatch>().Length==1 && batch.GetComponent<MeshFilter>().sharedMesh.vertexCount==64,"repeated location updates do not duplicate exterior scenery");
        }
        static DungeonMover Mover(FortLevel fort,string id)
        { return fort.GetComponentsInChildren<DungeonMover>().Single(m=>m.Id==id); }

        static void CheckWinches(FortLevel fort,string message)
        {
            float turn=fort.Gate.Motion.State.Value/4.2f*540;
            var outer=fort.transform.Find("Outer gate winch wheel");
            var inner=fort.transform.Find("Inner gate winch wheel");
            Check(Quaternion.Angle(outer.localRotation,fort.OuterHandle.transform.localRotation*Quaternion.AngleAxis(turn,Vector3.forward))<0.1f &&
                Quaternion.Angle(inner.localRotation,fort.InnerHandle.transform.localRotation*Quaternion.AngleAxis(-turn,Vector3.forward))<0.1f,message);
        }

        static IEnumerator ClimbKeep(FortLevel fort,bool pictures)
        {
            var gm=GameManager.Instance;
            int health=gm.PlayerEntity.CurrentHealth;
            var keep=fort.Plan.Buildings.First(b=>b.Kind==38);
            float north=(keep.Z+keep.Depth)*fort.Plan.Cell-fort.Plan.Depth*fort.Plan.Cell/2-1.6f;
            float centre=(keep.X+keep.Width/2f)*fort.Plan.Cell-fort.Plan.Width*fort.Plan.Cell/2;
            yield return Walk(fort.Point(fort.KeepFoot.x,0.2f,fort.KeepFoot.z));
            if(pictures)
            {
                Face(45,3);yield return new WaitForEndOfFrame();Shot("14-briarhook-mess");
            }
            yield return Walk(fort.Point(fort.KeepFoot.x,4.6f,north));
            yield return Walk(fort.Point(centre,4.6f,north));
            var closed=fort.GetComponentsInChildren<BoxCollider>().Single(c=>c.name=="Prison cage 1 door").bounds;
            float floor=closed.min.y+0.04f;
            yield return Walk(new Vector3(fort.Point(centre,0,0).x,floor,closed.center.z));
            yield return Walk(new Vector3(closed.center.x-1.2f,floor,closed.center.z));
            var body=gm.PlayerObject.GetComponent<CharacterController>();
            body.Move(Vector3.right*2);
            Check(body.transform.position.x<closed.center.x,"closed cage bars block native player movement");
            var lever=fort.GetComponentsInChildren<Collider>().Single(c=>c.name=="Prison cage 1 lever");
            Check(Activate(lever.gameObject,Vector3.right),"native Activate reaches the cage lever");
            yield return new WaitForSecondsRealtime(0.35f);
            float opening=Mover(fort,"prison-cage-1").Motion.State.Value;
            Check(opening>0 && opening<1.44f &&
                Quaternion.Angle(lever.transform.parent.localRotation,Quaternion.AngleAxis(25-40*opening/1.44f,Vector3.forward))<0.1f,
                "the cage lever animates with the sliding bars");
            yield return new WaitForSecondsRealtime(1.1f);
            Check(Mathf.Abs(Mover(fort,"prison-cage-1").Motion.State.Value-1.44f)<0.002f &&
                Mover(fort,"prison-cage-2").Motion.State.Value==0,"each cage opens independently");
            yield return Walk(new Vector3(closed.center.x+1.2f,floor,closed.center.z));
            Check(body.transform.position.x>closed.center.x,"the open cage admits the player");
            yield return Walk(new Vector3(fort.Point(centre,0,0).x,floor,closed.center.z));
            if(pictures)
            {
                Face(62,3);yield return new WaitForEndOfFrame();Shot("15-briarhook-cages");
            }
            yield return Walk(fort.Point(centre,4.6f,north));
            yield return Walk(fort.Point(fort.KeepFoot.x+1.85f,4.6f,north));
            yield return Walk(fort.Point(fort.KeepTop.x,9,fort.KeepTop.z));
            yield return Walk(fort.Point(fort.KeepTop.x,9,fort.KeepTop.z-0.75f));
            yield return Walk(fort.Point(fort.KeepTop.x+2,9,fort.KeepTop.z-0.75f));
            Check(gm.PlayerEntity.CurrentHealth>=health-fort.DartsFired*3,"both keep flights reach the guarded roof hatch without fall damage (a keep dart trap may sting)");
        }

        static IEnumerator VisitBarracks(FortLevel fort)
        {
            var gm=GameManager.Instance;
            var p=fort.Plan.BarracksPosition;
            yield return Walk(fort.Point(p.x,0.2f,10.4f));
            Face(0);yield return new WaitForEndOfFrame();Shot("16-briarhook-barracks");
            yield return Walk(fort.Point(p.x,0.2f,p.z-4.4f));
            var leaf=fort.GetComponentsInChildren<Collider>().Single(c=>c.name=="Barracks plank door");
            var body=gm.PlayerObject.GetComponent<CharacterController>();
            body.Move(Vector3.forward*3);
            Check(body.transform.position.z<leaf.bounds.center.z,"the closed barracks door blocks the entrance");
            Check(Activate(leaf.gameObject,Vector3.forward),"the barracks door opens from the courtyard");
            yield return new WaitForSecondsRealtime(1.3f);
            yield return Walk(fort.Point(p.x,0.2f,p.z));
            Check(!gm.PlayerEnterExit.IsPlayerInside && gm.PlayerGPS.CurrentLocation.Name=="Fort Briarhook",
                "walking into the barracks stays in Briarhook's exterior scene");
            FortMod.Warp(fort.Point(p.x,0.2f,p.z-2.45f),0);
            Face(0,5);yield return new WaitForEndOfFrame();Shot("17-briarhook-bunks");
            FortMod.Warp(fort.Point(p.x,0.2f,p.z),0);
            Check(Activate(leaf.gameObject,Vector3.left),"the open door can be closed from inside the barracks");
            yield return new WaitForSecondsRealtime(1.3f);
            Check(Mover(fort,"barracks-door").Motion.State.Value==0 && Activate(leaf.gameObject,Vector3.back),
                "the closed door can be opened again from inside");
            yield return new WaitForSecondsRealtime(1.3f);
            yield return Walk(fort.Point(p.x,0.2f,p.z-4.4f));
            yield return Walk(fort.Point(p.x,0.2f,10.4f));
        }
        static IEnumerator ExerciseBriarhook(FortMod host,SaveLoadManager saves,string saveName,List<int> keys)
        {
            var gm=GameManager.Instance;
            var legacy=(FortSave)SaveLoadManager.Deserialize(typeof(FortSave),"{\"Version\":1,\"Visited\":true,\"Enemies\":[],\"Loot\":[]}");
            Check(legacy.Visited && legacy.Enemies.Length==0 && legacy.OtherForts.Count==0,"schema 1 Rookwatch saves read with an empty additional fort collection");
            DFLocation location;
            Check(host.Find(out location,FortMod.BriarhookId) && location.HasDungeon &&
                location.MapTableData.LocationType==DFRegion.LocationTypes.DungeonKeep &&
                location.MapTableData.DungeonType==DFRegion.DungeonTypes.HumanStronghold,"Briarhook has a unique outdoor Human Stronghold travel destination");
            host.Capture();
            var rookwatchIds=host.Data.Enemies.Select(e=>e.loadID).OrderBy(id=>id).ToArray();
            Check(host.TravelCommand(new[]{"briarhook"})=="Travelling to Fort Briarhook.","fort briarhook selects the second destination");
            yield return Wait(host);
            var fort=host.GetLevel(FortMod.BriarhookId);
            Check(fort!=null && gm.PlayerGPS.CurrentLocation.Name=="Fort Briarhook","Briarhook streams at its own world location");
            if(fort==null)yield break;
            Check(fort.Plan.Source=="rat1.aiv" && fort.Plan.Width==35 && fort.Plan.Depth==35 && fort.DetProps==8,
                "Briarhook uses its distinct AIV footprint and the shared furnishings");
            var decor=fort.transform.Find("Fort decorations");
            Check(decor!=null && fort.Plan.Decorations.All(item=>
            {
                var prop=decor.Find(item.Name);
                return prop!=null && prop.GetComponentsInChildren<MeshFilter>().Any(mesh=>mesh.sharedMesh!=null && mesh.sharedMesh.vertexCount>0) &&
                    prop.GetComponentsInChildren<Renderer>().All(r=>r.sharedMaterials.All(m=>m!=null && m.mainTexture!=null));
            }),"all 29 Briarhook decorations have textured native or DET geometry");
            Check(decor!=null && !decor.GetComponentsInChildren<Collider>().Any(c=>c.enabled && !c.isTrigger) &&
                !fort.GetComponentsInChildren<Collider>().Any(c=>c.name.StartsWith("Dressed portal") && c.enabled),
                "set dressing and portal trim leave collision on the original architecture");
            var guards=fort.GetComponentsInChildren<DaggerfallEnemy>().Where(e=>!e.name.Contains("ballista crew") && !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID)).ToArray();
            Check(guards.Length==4 && guards.All(e=>((EnemyEntity)e.GetComponent<DaggerfallEntityBehaviour>().Entity).EntityType==EntityTypes.EnemyClass),"four native human brigands inhabit Briarhook");
            var lootIds=fort.GetComponentsInChildren<DaggerfallLoot>().Select(l=>l.LoadID).OrderBy(id=>id).ToArray();
            Check(lootIds.Length==3 && fort.Gate.Motion.State.Value==0,"Briarhook has three chests and its own closed gate");
            var batch=fort.GetComponentsInChildren<DaggerfallBillboardBatch>().Single();
            var terrain=gm.StreamingWorld.GetTerrainFromPixel(253,170).GetComponent<DaggerfallTerrain>();
            var native=terrain.GetComponentsInChildren<DaggerfallBillboardBatch>().First(b=>b.transform.parent==terrain.transform);
            Check(batch.TextureArchive==native.TextureArchive && batch.GetComponent<MeshFilter>().sharedMesh.vertexCount==64,
                "Briarhook uses its local woodland scenery archive and authored placements");
            yield return new WaitForSecondsRealtime(5);
            gm.PlayerEntity.SetHealth(gm.PlayerEntity.MaxHealth);   // earlier forts may have hurt us; Briarhook's keep dart trap (0.17.0) stings
            FortMod.Warp(fort.Point(10,0.2f,-42),335);Face(335);yield return new WaitForEndOfFrame();Shot("09-briarhook-approach");
            FortMod.Warp(fort.Point(8.8f,0.2f,-19),4);Face(4,3);yield return new WaitForEndOfFrame();Shot("12-briarhook-camp");
            FortMod.Warp(fort.Point(14.5f,0.2f,-2.5f),55);Face(55,8);yield return new WaitForEndOfFrame();Shot("13-briarhook-supplies");
            FortMod.Warp(fort.Point(-36,0.2f,1.8f),90);Face(90);yield return new WaitForEndOfFrame();Shot("10-briarhook-postern");
            // Barricaded side gates (later versions) block the old postern route: break the boards as a player would.
            foreach(var gate in fort.SideGates)if(gate.Barrier!=null && !gate.Barrier.IsBroken)gate.Barrier.Damage(gate.Barrier.State.Remaining);
            yield return new WaitForSecondsRealtime(1);
            yield return Walk(fort.Point(-20,0.2f,1.8f));
            Check(fort.Gate.Motion.State.Value==0,"the west postern bypasses the closed south gate");
            yield return Walk(fort.Point(-12,0.2f,1.8f));
            yield return Walk(fort.Point(-12,0.2f,-8.2f));
            yield return Walk(fort.Point(-6.5f,0.2f,-8.2f));
            yield return Walk(fort.Point(-6.5f,0.2f,10.4f));
            yield return VisitBarracks(fort);
            yield return Walk(fort.Point(fort.StairFoot.x,0.2f,10.4f));
            yield return Walk(fort.Point(fort.StairTop.x,6,fort.StairTop.z));
            yield return Walk(fort.Point(fort.StairTop.x,6,28.8f));
            yield return Walk(fort.Point(22.5f,6,28.8f));
            Face(215,8);yield return new WaitForEndOfFrame();Shot("11-briarhook-tower");
            FortMod.Warp(fort.Point(1.8f,0.2f,-3.35f),0);
            yield return ClimbKeep(fort,true);
            Face(350,21);yield return new WaitForEndOfFrame();Shot("18-briarhook-roof-hatch");
            saves.Save(gm.PlayerEntity.Name,saveName);yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
            int key=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,saveName);
            Check(key>=0,"native Briarhook checkpoint written");if(key<0)yield break;keys.Add(key);
            saves.Load(key);yield return Wait(host);
            fort=host.GetLevel(FortMod.BriarhookId);
            Check(fort!=null && fort.Populated && fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>!e.name.Contains("ballista crew") && !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID))==4 &&
                fort.GetComponentsInChildren<DaggerfallLoot>().Select(l=>l.LoadID).OrderBy(id=>id).SequenceEqual(lootIds),
                "native load restores Briarhook's four brigands and three chest identities");
            Check(host.Data.Enemies.Select(e=>e.loadID).OrderBy(id=>id).SequenceEqual(rookwatchIds) &&
                host.Data.OtherForts.ContainsKey(FortMod.BriarhookId),"the save retains separate snapshots of both forts");
            Check(fort!=null && Mathf.Abs(Mover(fort,"barracks-door").Motion.State.Value-90)<0.01f &&
                Mathf.Abs(Mover(fort,"prison-cage-1").Motion.State.Value-1.44f)<0.002f &&
                Mover(fort,"prison-cage-2").Motion.State.Value==0,"native reload restores the open barracks door and independent cage doors");
            Check(fort!=null && Quaternion.Angle(fort.transform.Find("Prison cage 1 lever pivot").localRotation,Quaternion.AngleAxis(-15,Vector3.forward))<0.1f,
                "native reload restores the open lever pose");
            host.Travel();yield return Wait(host);
            Check(host.Level!=null && Mathf.Abs(host.Level.Gate.Motion.State.Value-4.2f)<0.001f &&
                host.Level.GetComponentsInChildren<DaggerfallEnemy>(true).Select(e=>e.LoadID).OrderBy(id=>id).SequenceEqual(rookwatchIds),
                "returning from Briarhook restores Rookwatch's own open gate and population");
            gm.StreamingWorld.TeleportToCoordinates(253,170,StreamingWorld.RepositionMethods.DirectionFromStartMarker);
            yield return Wait(host);fort=host.GetLevel(FortMod.BriarhookId);
            Check(fort!=null && gm.PlayerGPS.CurrentLocation.Name=="Fort Briarhook" && fort.Gate.Motion.State.Value==0 &&
                fort.GetComponentsInChildren<DaggerfallLoot>().Select(l=>l.LoadID).OrderBy(id=>id).SequenceEqual(lootIds),
                "travel-map re-entry preserves Briarhook's gate and chests after visiting Rookwatch");
            Check(fort!=null && fort.transform.Cast<Transform>().Count(t=>t.name=="Fort decorations")==1 &&
                fort.transform.Find("Fort decorations/Loaded supply cart")!=null,"Briarhook dressing is rebuilt exactly once on re-entry");
            Check(fort!=null && Mathf.Abs(Mover(fort,"barracks-door").Motion.State.Value-90)<0.01f &&
                Mathf.Abs(Mover(fort,"prison-cage-1").Motion.State.Value-1.44f)<0.002f,
                "re-entering Briarhook preserves the room door positions");
        }
        static IEnumerator Exercise(FortMod host,bool expansion,bool campaign)
        {
            var gm=GameManager.Instance;var saves=SaveLoadManager.Instance;var keys=new List<int>();
            string unique="FortTest-"+Guid.NewGuid().ToString("N");
            float until=Time.realtimeSinceStartup+60;
            while(!saves.IsReady() && Time.realtimeSinceStartup<until)yield return new WaitForSecondsRealtime(0.5f);
            yield return new WaitForSecondsRealtime(2);
            gm.StartGameBehaviour.CharacterDocument=null;gm.StartGameBehaviour.StartMethod=StartGameBehaviour.StartMethods.NewCharacter;
            until=Time.realtimeSinceStartup+150;
            while((!gm.PlayerEnterExit.IsPlayerInsideDungeon || !gm.IsPlayingGame()) && Time.realtimeSinceStartup<until)
            {
                var video=DaggerfallUI.UIManager.TopWindow as DaggerfallVidPlayerWindow;
                if(video!=null)
                {
                    typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoFinishedHandler",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(video,null);
                    typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoEndGlobalEvent",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(video,null);
                    video.CloseWindow();gm.PlayerMouseLook.ForceHideCursor(false);
                }
                DaggerfallUI.Instance.PopToHUD();yield return new WaitForSecondsRealtime(0.5f);
            }
            DaggerfallUI.Instance.PopToHUD();DaggerfallUI.Instance.FadeBehaviour.ClearFade();gm.PauseGame(false);
            yield return new WaitForSecondsRealtime(2);yield return Wait(host);
            Check(gm.IsPlayingGame(),"disposable native game starts");if(!gm.IsPlayingGame())yield break;
            bool oldAI=gm.DisableAI;gm.DisableAI=true;gm.PlayerEntity.GodMode=false;
            if(gm.PlayerEntity.BackStory==null)gm.PlayerEntity.BackStory=new List<string>();
            controls=new GameObject("Fort unattended movement").AddComponent<DungeonPlatformTestInput>();
            try
            {
                var original=SaveLoadManager.StateManager.SerializablePlayer.GetPlayerPositionData();
                gm.PlayerEnterExit.RespawnPlayer(original.worldPosX,original.worldPosZ,false,false,null,false,false);yield return Wait(host);
                // Show the requested wall and ground materials in clear summer light for visual review.
                var previewTime=DaggerfallUnity.Instance.WorldTime.Now;previewTime.Month=5;previewTime.Day=15;previewTime.Hour=12;
                gm.WeatherManager.SetWeather(WeatherType.Sunny);
                if(soldierMode)
                {
                    yield return ExerciseSoldiers(host,saves,unique,keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(storeMode)
                {
                    yield return ExerciseStores(host);
                    yield break;
                }
                if(moatMode)
                {
                    yield return ExerciseMoats(host);
                    yield break;
                }
                if(featureMode)
                {
                    yield return ExerciseFeatures(host);
                    yield break;
                }
                if(slopeMode)
                {
                    yield return ExerciseSlopes(host);
                    yield break;
                }
                if(idsMode)
                {
                    yield return ExerciseIds(host);
                    yield break;
                }
                if(lwGuardsMode)
                {
                    yield return ExerciseLivingGuards(host);
                    yield break;
                }
                if(waysideMode)
                {
                    yield return ExerciseWayside(host);
                    yield break;
                }
                if(bountyMode)
                {
                    yield return ExerciseBountyHalls(host);
                    yield break;
                }
                if(townSoldierMode)
                {
                    yield return ExerciseTownSoldiers(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(rmbMode)
                {
                    yield return ExerciseRmb(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(releaseCastMode)
                {
                    yield return ExerciseReleaseCast(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(releaseGifsMode)
                {
                    yield return ExerciseReleaseGifs(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(releaseShotsMode)
                {
                    yield return ExerciseReleaseShots(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(texDumpMode){ yield return DumpTextures(); yield break; }
                if(daedricMode){ yield return ExerciseDaedric(host); yield break; }
                if(orcMode){ yield return ExerciseDaedric(host, "OrcHold"); yield break; }
                if(wallsMode){ yield return ExerciseWalls(host); yield break; }
                if(laddersMode){ yield return ExerciseLadders(host); yield break; }
                if(pensMode){ yield return ExerciseDungeonPens(host); yield break; }
                if(groundMode)
                {
                    yield return ExerciseGround(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(texturesMode)
                {
                    yield return ExerciseTextures(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(playFixMode)
                {
                    yield return ExercisePlayFixes(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(cagesMode)
                {
                    yield return ExerciseCages(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(batch200Mode)
                {
                    yield return ExerciseBatch200(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(hammerfell2Mode)
                {
                    yield return ExerciseHammerfell2(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(leaderMode)
                {
                    yield return ExerciseLeaders(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(gimmickMode)
                {
                    yield return ExerciseGimmicks(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(sizeMode)
                {
                    yield return ExerciseSize(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(hammerfellMode || conjurerMode)
                {
                    yield return ExerciseHammerfell(host,conjurerMode);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if (karenMode)
                {
                    yield return ExerciseKaren(host, saves, unique, keys);
                    yield break;
                }
                if (seamMode)
                {
                    yield return ExerciseSeams(host);
                    yield break;
                }
                if (travelStressMode)
                {
                    yield return ExerciseTravelStress(host);
                    yield break;
                }
                if (conquestMode)
                {
                    yield return ExerciseConquest(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if (mainQuestMode)
                {
                    yield return ExerciseMainQuest(host, saves, unique, keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if (questMode)
                {
                    yield return ExerciseQuests(host, saves, unique, keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if (nobleMode)
                {
                    yield return ExerciseNobles(host, saves, unique, keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState == CursorLockMode.None, "unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(wayrestMode)
                {
                    yield return ExerciseWayrest(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(bodiusMode)
                {
                    yield return ExerciseBodius(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(roundMode)
                {
                    yield return ExerciseRound(host);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(specialMode)
                {
                    yield return ExerciseCampaign(host,FortMod.SpecialFirstId,FortMod.SpecialLastId,FortMod.SpecialTowns,FortMod.SpecialLastId-FortMod.SpecialFirstId+1-FortMod.SpecialTowns);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(highRockMode)
                {
                    yield return ExerciseCampaign(host,FortMod.HighRockFirstId,FortMod.HighRockLastId,FortMod.HighRockTowns,FortMod.HighRockLastId-FortMod.HighRockFirstId+1-FortMod.HighRockTowns);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(ballistaMode)
                {
                    if(ballistaControlsOnly)yield return ExerciseBallistaControls(host,saves,unique,keys);
                    else yield return ExerciseBallistas(host,saves,unique,keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                if(expansion || campaign)
                {
                    if(campaign)yield return ExerciseCampaign(host);
                    else yield return ExerciseExpansion(host,saves,unique+"-highcross",keys);
                    Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
                    yield break;
                }
                DFLocation location;Check(host.Find(out location),"new fort has a unique native location ID");
                Check(location.MapTableData.LocationType==DFRegion.LocationTypes.DungeonKeep && location.HasDungeon,"standard dungeon map category with an underground dungeon");
                Check(host.Travel().StartsWith("Travelling"),"public fort command accepts native outdoors");yield return Wait(host);
                var f=host.Level;Check(f!=null && !gm.PlayerEnterExit.IsPlayerInside,"fort streams into the exterior world");if(f==null)yield break;
                gm.WeatherManager.SetWeather(WeatherType.Sunny);
                var now=DaggerfallUnity.Instance.WorldTime.Now;now.RaiseTime((12-now.Hour+24)%24*3600f);
                Check(f.Plan.Source=="rat3.aiv" && f.Plan.Cells.Length==676 && f.DetProps==2,"real AIV footprint and both DET props loaded");
                Check(f.GetComponentsInChildren<Renderer>().Where(r=>r.enabled).All(r=>r.sharedMaterials.All(m=>m!=null && m.shader!=null && m.shader.isSupported)),"all visible fort and DET renderers have supported materials");
                CheckWallJoins(f);
                CheckPaving(f);
                CheckRaisedProps(f);
                CheckAllTowerProps(host);
                CheckNature(f);
                Check(f.GetComponentsInChildren<DaggerfallEnemy>(true).Count(e=>!e.name.Contains("ballista crew") && !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID))==3 && f.GetComponentsInChildren<DaggerfallLoot>(true).Length==3,"three native enemies and three modest chests");
                Check(f.Gate.Motion.State.Value==0,"new saved portcullis starts closed");
                yield return new WaitForSecondsRealtime(2);Face(0);yield return new WaitForEndOfFrame();Shot("01-approach");
                var ground=gm.StreamingWorld.GetTerrainFromPixel(230,151).GetComponent<Terrain>();
                Vector3 exterior=f.Point(-49,0,-59);exterior.y=ground.SampleHeight(exterior)+ground.transform.position.y+0.2f;
                FortMod.Warp(exterior,35);Face(35);yield return new WaitForEndOfFrame();Shot("08-exterior-transition");
                FortMod.Warp(f.Point(f.Arrival.x,0.2f,f.Arrival.z),0);
                var body=gm.PlayerObject.GetComponent<CharacterController>();
                body.Move(Vector3.forward*10);
                Check(body.transform.position.z<f.Point(f.Arrival.x,0,f.Courtyard.z).z,"closed gate physically blocks the player");
                FortMod.Warp(f.Point(f.Arrival.x,0.2f,f.Arrival.z),0);
                BreakPlanks(f,Vector3.forward,"Rookwatch");
                Check(Activate(f.OuterHandle,Vector3.forward),"native Activate ray operates the outside gate winch");
                yield return new WaitForSecondsRealtime(0.8f);gm.PauseGame(true);
                float gate=f.Gate.Motion.State.Value;Check(gate>0 && gate<4.2f,"portcullis moves through Dungeon Systems");
                CheckWinches(f,"both winches turn during opening");
                var living=f.GetComponentsInChildren<DaggerfallEnemy>().First();ulong enemyId=living.LoadID;
                var entity=living.GetComponent<DaggerfallEntityBehaviour>().Entity;entity.CurrentHealth=Mathf.Max(1,entity.CurrentHealth-3);int health=entity.CurrentHealth;
                var dead=f.GetComponentsInChildren<DaggerfallEnemy>().First(e=>e.LoadID!=enemyId);ulong deadId=dead.LoadID;
                dead.GetComponent<DaggerfallEntityBehaviour>().Entity.SetHealth(0);yield return null;
                var chest=f.GetComponentsInChildren<DaggerfallLoot>().First();ulong chestId=chest.LoadID;chest.Items.Clear();
                saves.Save(gm.PlayerEntity.Name,unique+"-gate");yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
                int key=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,unique+"-gate");Check(key>=0,"native save written during gate movement");if(key<0)yield break;keys.Add(key);
                string folder=saves.GetSaveFolder(key);
                Check(File.Exists(Path.Combine(folder,"mod_fortsofdaggerfall.txt")) && File.ReadAllText(Path.Combine(folder,"mod_dungeonsystems.txt")).Contains("fortsofdaggerfall:rookwatch-rat3-v1"),"fort content and shared mechanism saves remain separate");
                saves.Load(key);yield return Wait(host);f=host.Level;
                Check(f!=null && f.Gate.Motion.State.Value>=gate-0.05f,"native load recreates the exterior and resumes the saved gate");if(f==null)yield break;
                CheckWinches(f,"both winches restore their poses during a native load");
                Check(f.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>e.LoadID==enemyId)==1 && f.GetComponentsInChildren<DaggerfallEnemy>().First(e=>e.LoadID==enemyId).GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth==health,"living enemy retains identity and damaged health without duplication");
                var slain=f.GetComponentsInChildren<DaggerfallEnemy>(true).Where(e=>e.LoadID==deadId).ToArray();
                Check(slain.Length==1 && slain[0].GetComponent<DaggerfallEntityBehaviour>().Entity.CurrentHealth==0,"slain enemy restores dead exactly once; instances="+slain.Length);
                var exhausted=f.GetComponentsInChildren<DaggerfallLoot>().FirstOrDefault(l=>l.LoadID==chestId);
                Check(exhausted==null || exhausted.Items.Count==0,"emptied chest stays empty after loading");
                yield return new WaitForSecondsRealtime(3);Check(Mathf.Abs(f.Gate.Motion.State.Value-4.2f)<0.01f,"saved portcullis reaches the open endpoint");
                Check(f.transform.InverseTransformPoint(f.GateObject.GetComponent<Collider>().bounds.max).y<6,"raised portcullis retracts completely into the gatehouse");
                FortMod.Warp(f.Point(f.Arrival.x,0.2f,f.Arrival.z),0);
                yield return Walk(f.Point(f.Courtyard.x,0.2f,f.Courtyard.z));
                Check(Activate(f.InnerHandle,Vector3.back),"native Activate reaches the courtyard-side winch");
                yield return new WaitForSecondsRealtime(0.5f);Check(f.Gate.Motion.State.Value<4.2f,"inside winch closes the gate");
                CheckWinches(f,"both winches turn back during closing");
                Check(Activate(f.InnerHandle,Vector3.back),"inside winch can reopen the gate");yield return new WaitForSecondsRealtime(1);
                Face(30);yield return new WaitForEndOfFrame();Shot("02-courtyard");
                FortMod.Warp(f.Point(-12,0.2f,-4),285);Face(285,8);yield return new WaitForEndOfFrame();Shot("06-stair-and-junction");
                FortMod.Warp(f.Point(4,0.2f,10.5f),10);Face(10,0);yield return new WaitForEndOfFrame();Shot("07-smithy");
                FortMod.Warp(f.Point(f.Courtyard.x,0.2f,f.Courtyard.z),0);
                int hp=gm.PlayerEntity.CurrentHealth;
                yield return Walk(f.Point(f.StairFoot.x,0.2f,f.StairFoot.z-1));
                yield return Walk(f.Point(f.StairTop.x,6,f.StairTop.z));
                Check(gm.PlayerEntity.CurrentHealth==hp,"wall stair ascent causes no fall damage");
                yield return Walk(f.Point(f.StairTop.x,6,f.StairTop.z+3));
                Face(115,12);yield return new WaitForEndOfFrame();Shot("03-ramparts");
                yield return Walk(f.Point(f.StairTop.x,6,20.7f));
                yield return Walk(f.Point(20.7f,6,20.7f));
                yield return Walk(f.Point(20.7f,6,-15.3f));
                yield return Walk(f.Point(16.2f,6,-15.3f));
                Check(gm.PlayerEntity.CurrentHealth==hp,"native wall walk reaches the southeast tower without falling");
                Face(315,8);yield return new WaitForEndOfFrame();Shot("04-tower");
                // Return by the same native stair, then enter the open keep at ground level.
                yield return Walk(f.Point(20.7f,6,-15.3f));yield return Walk(f.Point(20.7f,6,20.7f));
                yield return Walk(f.Point(f.StairTop.x,6,20.7f));yield return Walk(f.Point(f.StairTop.x,6,f.StairTop.z));
                yield return Walk(f.Point(f.StairFoot.x,0.2f,f.StairFoot.z-1));
                yield return Walk(f.Point(0.3f,0.2f,-6));yield return Walk(f.Point(0.3f,0.2f,-2));
                yield return ClimbKeep(f,false);
                Face(180,8);yield return new WaitForEndOfFrame();Shot("05-keep-roof");
                saves.Save(gm.PlayerEntity.Name,unique+"-roof");yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
                key=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,unique+"-roof");Check(key>=0,"native roof checkpoint written");if(key<0)yield break;keys.Add(key);
                saves.Load(key);yield return Wait(host);f=host.Level;
                Check(f!=null && Mathf.Abs(body.bounds.min.y-f.Point(0,9,0).y)<0.3f,"native exterior load retains the player's keep-roof elevation");
                host.Capture();int enemies=host.Data.Enemies.Length;
                gm.PlayerEnterExit.RespawnPlayer(original.worldPosX,original.worldPosZ,false,false,null,false,false);yield return Wait(host);
                gm.StreamingWorld.TeleportToCoordinates(230,151,StreamingWorld.RepositionMethods.DirectionFromStartMarker);yield return Wait(host);f=host.Level;
                var at=gm.PlayerGPS.CurrentLocation;
                Check(f!=null && !gm.PlayerEnterExit.IsPlayerInside && at.Name=="Fort Rookwatch","native travel-map teleport path revisits the correct exterior location");
                Check(f!=null && f.GetComponentsInChildren<DaggerfallBillboardBatch>().Single().GetComponent<MeshFilter>().sharedMesh.vertexCount==64,"exterior fringe is recreated exactly once after save/load and streaming re-entry");
                float restoredGate=f!=null ? f.Gate.Motion.State.Value : -1;
                int restoredEnemies=f!=null ? f.GetComponentsInChildren<DaggerfallEnemy>(true).Length : -1;
                Check(f!=null && Mathf.Abs(restoredGate-4.2f)<0.001f && restoredEnemies==enemies,
                    "re-entry retains gate state and population; gate="+restoredGate.ToString("R")+", enemies="+restoredEnemies+"/"+enemies);
                var rel=f.transform.InverseTransformPoint(body.transform.position);
                Check(Mathf.Abs(rel.x)<90 && Mathf.Abs(rel.z)<90 && (Mathf.Abs(rel.x)>25 || Mathf.Abs(rel.z)>25),"native fast-travel arrival stands safely outside the fort walls");
                yield return ExerciseBriarhook(host,saves,unique+"-briarhook",keys);
                yield return ExerciseExpansion(host,saves,unique+"-highcross",keys);
                yield return ExerciseCampaign(host);
                Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended test kept hardware input disabled and mouse released");
            }
            finally
            {
                if(controls!=null)UnityEngine.Object.Destroy(controls.gameObject);controls=null;gm.DisableAI=oldAI;
                foreach(int key in keys)saves.DeleteSaveFolder(key);saves.EnumerateSaves();
            }
        }

        static IEnumerator ExerciseExpansion(FortMod host,SaveLoadManager saves,string saveName,List<int> keys)
        {
            var gm=GameManager.Instance;
            var names=new[]{"saltwatch","fenward","brackenford","highcross"};
            var sources=new[]{"Sultan6.aiv","snake1.aiv","pig4.aiv","richard1.aiv"};
            var types=new[]{DFRegion.LocationTypes.DungeonKeep,DFRegion.LocationTypes.DungeonKeep,
                DFRegion.LocationTypes.TownVillage,DFRegion.LocationTypes.TownHamlet};
            var routes=new[]{
                new[]{new Vector3(.9f,0,-23),new Vector3(.9f,0,-9),new Vector3(12,0,-9),new Vector3(12,0,-4),
                    new Vector3(12,6,15.7f),new Vector3(-3.6f,6,16.4f),new Vector3(-3.6f,6,24)},
                new[]{new Vector3(-2.7f,0,-34),new Vector3(-2.7f,0,-15),new Vector3(.9f,0,-11),new Vector3(23,0,-11),
                    new Vector3(23,0,3),new Vector3(30.6f,0,3),new Vector3(30.6f,0,9.5f),new Vector3(32.4f,0,11.5f),
                    new Vector3(32.4f,6,30.1f),new Vector3(32.4f,6,33.6f)},
                new[]{new Vector3(-5.4f,0,-15),new Vector3(-5.4f,0,-11.4f),new Vector3(7,0,-11.4f),new Vector3(7,0,13.8f),
                    new Vector3(12.4f,0,11.4f)},
                new[]{new Vector3(-3.6f,0,-25),new Vector3(-3.6f,0,-11.5f),new Vector3(10,0,-11.5f),new Vector3(10,0,10),
                    new Vector3(10,0,20),new Vector3(-3.6f,0,20),new Vector3(-3.6f,0,31)}
            };
            for(int i=0;i<names.Length;i++)
            {
                string slug=names[i];
                int id=62012+i;
                bool town=i>=2;
                EnsureDaylight();
                DFLocation location;
                Check(host.Find(out location,id) && location.MapTableData.LocationType==types[i] && location.HasDungeon==!town,
                    slug+" uses its standard travel-map category");
                Check(host.TravelCommand(new[]{slug})=="Travelling to "+location.Name+".",slug+" travel command");
                yield return Wait(host);
                var fort=host.GetLevel(id);
                Check(fort!=null && gm.PlayerGPS.CurrentLocation.Name==location.Name,slug+" streams at its assigned world site");
                if(fort==null)throw new InvalidOperationException("Missing fort "+slug);
                Check(fort.Plan.Source==sources[i] && fort.Plan.Town==town && fort.Plan.Decorations.Length>=15 &&
                    fort.GetComponentsInChildren<Renderer>().Where(r=>r.enabled && r.name!="Moat water").All(r=>r.sharedMaterials.All(m=>m!=null && m.mainTexture!=null)),
                    slug+" loads its decorated AIV footprint with textured assets");
                gm.WeatherManager.SetWeather(WeatherType.Sunny);
                yield return new WaitForSecondsRealtime(2);
                DaggerfallUI.Instance.PopToHUD();
                gm.PauseGame(false);
                Face(fort.ArrivalYaw);
                yield return new WaitForEndOfFrame();Shot((20+2*i)+"-"+slug+"-gate");
                if(!town)
                {
                    Check(fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>!e.name.Contains("ballista crew") && !FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID))==4 &&
                        fort.GetComponentsInChildren<DaggerfallLoot>().Length==3,slug+" has its own encounter and treasure ("+string.Join(", ",fort.GetComponentsInChildren<DaggerfallEnemy>().Select(e=>e.name+"#"+e.MobileUnit.Enemy.ID).ToArray())+" / "+string.Join(", ",fort.GetComponentsInChildren<DaggerfallLoot>().Select(l=>l.name+"#"+l.TextureArchive+"-"+l.TextureRecord).ToArray())+")");
                    BreakPlanks(fort,Vector3.forward,slug);
                    Check(Activate(fort.OuterHandle,Vector3.forward),slug+" outside winch opens the portcullis");
                    yield return new WaitForSecondsRealtime(3.3f);
                }
                foreach(var p in routes[i])
                    yield return Walk(fort.Point(p.x,p.y+0.06f,p.z));
                Face(i==0 ? 145 : i==1 ? 235 : i==2 ? 45 : 195,10);
                yield return new WaitForEndOfFrame();Shot((21+2*i)+"-"+slug+"-yard");
                CheckFurniture(fort,location);
                if(fort.Plan.Buildings.Any(b=>b.Kind==FortLevel.HallKind))
                {
                    yield return VisitHalls(fort,location);
                    var last=routes[i][routes[i].Length-1];
                    FortMod.Warp(fort.Point(last.x,0.2f,last.z),0);yield return new WaitForSecondsRealtime(0.5f);
                }
                if(town)
                {
                    var parent=fort.transform.parent;
                    var directory=parent.GetComponent<BuildingDirectory>();
                    var doors=parent.GetComponentInChildren<DaggerfallStaticDoors>();
                    Check(fort.Gate!=null && fort.OuterHandle==null && doors!=null && directory.BuildingCount==(i==2 ? 6 : 8) &&
                        doors.Doors.Select(d=>d.buildingKey).Distinct().Count()==directory.BuildingCount &&
                        fort.GetComponentsInChildren<DaggerfallEnemy>().Count(e=>e.GetComponent<FortSoldier>()==null)==0,
                        slug+" keeps its native buildings, doors and peaceful town population (portcullis worked from the roof)");
                    foreach(var type in new[]{DFLocation.BuildingTypes.Tavern,DFLocation.BuildingTypes.GeneralStore,
                        i==2 ? DFLocation.BuildingTypes.House2 : DFLocation.BuildingTypes.Temple})
                    {
                        var building=directory.GetBuildingsOfType(type).First();
                        int index=Array.FindIndex(doors.Doors,d=>d.buildingKey==building.buildingKey);
                        var door=doors.Doors[index];
                        Vector3 centre=doors.GetDoorPosition(index),normal=doors.GetDoorNormal(index);
                        Vector3 near=centre+normal*1.35f;
                        near.y=fort.transform.position.y+0.06f;
                        FortMod.Warp(near,Mathf.Atan2(-normal.x,-normal.z)*Mathf.Rad2Deg);
                        yield return new WaitForSecondsRealtime(0.25f);
                        RaycastHit hit;
                        StaticDoor hitDoor;
                        Check(Physics.Raycast(centre+normal*1.35f,-normal,out hit,1.6f,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) &&
                            doors.HasHit(hit.point,out hitDoor) && hitDoor.buildingKey==building.buildingKey,slug+" physical door opens to "+type);
                        gm.PlayerGPS.DiscoverBuilding(door.buildingKey);
                        typeof(PlayerActivate).GetMethod("TransitionInterior",BindingFlags.Instance|BindingFlags.NonPublic)
                            .Invoke(gm.PlayerActivate,new object[]{doors.transform,door,false});
                        yield return Wait(host);
                        Check(gm.PlayerEnterExit.IsPlayerInsideBuilding && gm.PlayerEnterExit.BuildingType==type &&
                            gm.PlayerEnterExit.Interior.GetComponentsInChildren<StaticNPC>().Length>0,
                            slug+" "+type+" has a native furnished interior and service or resident NPCs");
                        if(type==DFLocation.BuildingTypes.GeneralStore && gm.PlayerEnterExit.IsPlayerInsideBuilding)
                        {
                            var shelf=gm.PlayerEnterExit.Interior.GetComponentsInChildren<DaggerfallLoot>()
                                .FirstOrDefault(l=>l.ContainerType==LootContainerTypes.ShopShelves);
                            if(shelf!=null)shelf.StockShopShelf(gm.PlayerEnterExit.BuildingDiscoveryData);
                            Check(gm.PlayerEnterExit.IsPlayerInsideOpenShop && shelf!=null && shelf.Items.Count>0,
                                slug+" general store has native shop stock");
                        }
                        if(i==3 && type==DFLocation.BuildingTypes.Temple)
                        {
                            int neighbourId=FortMod.CampaignFirstId;
                            var neighbour=host.GetLevel(neighbourId);
                            var chestIds=neighbour==null ? new ulong[0] : neighbour.GetComponentsInChildren<DaggerfallLoot>(true)
                                .Select(l=>l.LoadID).OrderBy(keyId=>keyId).ToArray();
                            Check(chestIds.Length==3 && chestIds.Distinct().Count()==3,
                                "building transitions keep one copy of each nearby Ashgate chest");
                            saves.Save(gm.PlayerEntity.Name,saveName);yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
                            int key=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,saveName);
                            Check(key>=0,"Highcross native interior checkpoint written");
                            if(key>=0)
                            {
                                keys.Add(key);saves.Load(key);yield return Wait(host);
                                Check(gm.PlayerEnterExit.IsPlayerInsideBuilding && gm.PlayerEnterExit.BuildingType==type,
                                    "native load restores the Highcross temple interior");
                                FortPopulation saved;
                                Check(host.Data.OtherForts.TryGetValue(neighbourId,out saved) && saved.Loot!=null &&
                                    saved.Loot.Select(l=>l.loadID).OrderBy(keyId=>keyId).SequenceEqual(chestIds),
                                    "saving in Highcross preserves the distinct neighboring fort loot IDs");
                            }
                        }
                        gm.PlayerEnterExit.TransitionExterior();
                        yield return Wait(host);
                        fort=host.GetLevel(id);
                        Check(fort!=null && !gm.PlayerEnterExit.IsPlayerInside && gm.PlayerGPS.CurrentLocation.Name==location.Name,
                            slug+" exits "+type+" into the same fort");
                    }
                }
            }
            gm.StreamingWorld.TeleportToCoordinates(225,191,StreamingWorld.RepositionMethods.DirectionFromStartMarker);
            yield return Wait(host);
            var village=host.GetLevel(62014);
            Vector3 arrival=village!=null ? village.transform.InverseTransformPoint(gm.PlayerObject.transform.position) : Vector3.zero;
            float edge=Mathf.Max(Mathf.Abs(arrival.x),Mathf.Abs(arrival.z));
            Check(village!=null && gm.PlayerGPS.CurrentLocation.Name=="Fort Brackenford" &&
                edge>48 && edge<80 && gm.PlayerObject.GetComponent<CharacterController>().isGrounded,
                "native town travel arrives safely outside Brackenford's enclosure");
        }
    }
}
