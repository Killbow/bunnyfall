using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DungeonSystems;

namespace FortsOfDaggerfall
{
    [Serializable] public class FortBuilding
    {
        public int Kind, Step, X, Z, Width, Depth, Yaw, WestOpening;
        public bool DressedEntrance;
        // Kind 700 (outside the AIV codes) is an enterable hall rebuilt from an AIV enclosure; Use picks its furnishing.
        public string Use;
    }
    [Serializable] public class FortPath { public Vector3 Start, End; public float Width; }
    [Serializable] public class FortScenery { public Vector3 Position; public int Record; }
    [Serializable] public class FortEnemy { public Vector3 Position; public MobileTypes Type; }
    [Serializable] public class FortChest { public Vector3 Position; public int Gold; }
    [Serializable] public class FortDecoration
    {
        public string Name, BannerMaterial;
        public Vector3 Position;
        public uint Model;
        public int Archive, Record;
        public float Width, Yaw;
        // Nonzero makes a people flat a talkable exterior NPC of this faction.
        public int Faction;
        public bool Civilian;
    }
    [Serializable] public class FortYardFeature
    {
        public string Style;
        public Vector3 Position;
        public float Yaw;
    }
    [Serializable] public class FortPlan
    {
        public string Source, SourceSHA256;
        public int Width, Depth;
        public float Cell;
        public int[] Cells;
        public FortBuilding[] Buildings;
        public string SessionId;
        public int MainGateStep;
        public bool BoundaryTrim;
        public bool Town, AuthoredYard;
        public Vector3[] Smithies, MarketStalls, Camps;
        public Vector3[] RedguardPatrols;
        public Vector3[] RampartWalk;
        public FortYardFeature Feature;
        public Rect[] BuildingFloors;
        public Vector3 StairFoot, StairTop, Tent;
        public float LandingDepth;
        public FortPath[] Paths, Stockades;
        public FortScenery[] Scenery;
        public FortEnemy[] Enemies;
        public FortChest[] Chests;
        public FortDecoration[] Decorations;
        public bool HasBarracks;
        public Vector3 BarracksPosition;
        // 0.8.0, optional: tower look (FortTowers.cs; empty = Square) and keep storeys (0 = 2; up to 4).
        public string TowerStyle;
        public int KeepFloors;
        // 0.8.0 special forts: "RoundDonjon" keep, a ballista on every tower, and the fort's special build (FortSpecial.cs).
        public string KeepStyle, Special;
        public bool BallistaAll;
        public string DesertPalette, DesertRoof;
        public bool DesertRuin;
        // 0.20.0 (FortHammerfell2.cs): the second Hammerfell batch's scenario, and the generic ruin flag of its undead forts.
        public string Scenario; public bool Ruin;
        // 0.20.0 (FortEntrances.cs): the dungeon entrance's look, nailed boards over it, and the garrison's kind when the cellar's differs.
        public string Entrance, SurfaceType; public bool Sealed;
        public FortYardFeature[] DesertPlots;
        // Forts 200 (FortBatch200.cs): RMB pack dressing ("Boulders,FlatRocks,Stalls,Folk,Domes,Arches,Hills,Bridge"), the band holding an
        // invaded town, and the two regions whose squads fight at a border battle fort.
        public string Rmb, Invaders; public string[] BattleRegions;
    }
    public partial class FortLevel : MonoBehaviour
    {
        public FortPlan Plan;
        public FortMod Host;
        public int LocationId;
        public float ArrivalYaw;
        public DungeonSession Session;
        public DungeonMover Gate;
        public DungeonTrigger OuterLever, InnerLever;
        public GameObject OuterHandle, InnerHandle, GateObject;
        public Vector3 Arrival, Courtyard, StairFoot, StairTop, KeepFoot, KeepTop;
        public bool Populated;
        public Vector2Int MapPixel;
        public int DetProps;
        public string RegionName;
        readonly List<UnityEngine.Object> owned = new List<UnityEngine.Object>();
        readonly Dictionary<int, Material> surfaces = new Dictionary<int, Material>();
        readonly List<Rect> paving = new List<Rect>(), pavingCuts = new List<Rect>();
        readonly List<Transform> movingGeometry = new List<Transform>();
        ClimateBases climate;
        Transform gateGeometry;
        DaggerfallTerrain exteriorTerrain;
        DaggerfallBillboardBatch fringe;
        DaggerfallDateTime.Seasons fringeSeason;
        Material naturalGround;
        int naturalGroundRecord = 1, naturalGroundArchive = -1;
        float S { get { return Plan.Cell; } }
        internal float HalfX { get { return Plan.Width * S/2; } }
        internal float HalfZ { get { return Plan.Depth * S/2; } }
        public Vector3 Point(float x, float y, float z) { return transform.TransformPoint(new Vector3(x,y,z)); }
        Vector3 Cell(float x, float height, float z) { return new Vector3(x*S-HalfX, height, z*S-HalfZ); }
        public bool Contains(Vector3 world)
        {
            var p = transform.InverseTransformPoint(world);
            if (Plan.Special == "Divia") return Mathf.Abs(p.x) < HalfX + 18 && Mathf.Abs(p.z) < HalfZ + 18 && p.y > -12 && p.y < 20;
            return Mathf.Abs(p.x)<Mathf.Max(HalfX,PalisadeX)+8 && Mathf.Abs(p.z)<Mathf.Max(HalfZ,PalisadeZ)+8 && p.y > -5 && p.y < 20;   // 0.9.2: Bodius palisade too
        }
        Material Surface(int kind)
        {
            Material material;
            if (surfaces.TryGetValue(kind, out material)) return material;
            if (kind >= DaedricBlocks && kind <= DaedricLava)
            {
                material = DaedricSurface(kind);
                surfaces.Add(kind, material); owned.Add(material); return material;
            }
            if (kind == KarenGold)
            {
                material = DungeonArt.Material(DungeonArt.Gold());
                surfaces.Add(kind, material); owned.Add(material); return material;
            }
            // Kinds 7 and 8 are the climate's ground-set water (record 0) and dirt (record 1) tiles, used for moats.
            // Kind 9 (0.8.0) is grey slate shingle from the swamp roof set, for conical tower roofs; kind 10 the climate's
            // stone ground tile, for Civita's cliffs.
            int[] archives = {309,317,171,132,119,154,133,0,0,469,0,0}; int[] records = {1,0,0,1,0,2,0,0,1,2,3,0};
            int archive=kind<2 ? ClimateSwaps.ApplyClimate(archives[kind],records[kind],climate,ClimateSeason.Summer) :
                kind==7 || kind==8 || kind==10 ? ClimateSwaps.GetGroundArchive(climate,ClimateSeason.Summer) : archives[kind];
            int record = records[kind];
            if (!string.IsNullOrEmpty(Plan.DesertPalette)) DesertTexture(kind, ref archive, ref record);
            var texture = kind == KarenHarling ? DungeonArt.Texture("karen_harling") :
                DungeonArt.Vanilla(archive, record);   // 1.0.4: HD packs too
            material = new Material(Shader.Find("Daggerfall/Default")); material.mainTexture = texture;
            if (kind == 0 && Plan.DesertPalette == "Clay") material.color = new Color(1f, 0.8f, 0.69f);
            surfaces.Add(kind, material); owned.Add(material); return material;
        }
        Material NaturalGround()
        {
            if (naturalGround == null)
            {
                naturalGround = new Material(Shader.Find("Daggerfall/Default"));
                owned.Add(naturalGround);
            }
            return naturalGround;
        }
        GameObject Box(string name, Vector3 centre, Vector3 size, int surface=0, Transform parent=null)
        { return Box(name,centre,size,surface,parent,Quaternion.identity); }
        GameObject Box(string name, Vector3 centre, Vector3 size, int surface, Transform parent, Quaternion rotation)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = name;
            go.transform.SetParent(parent ?? transform, false); go.transform.localPosition = centre; go.transform.localScale = size;
            go.transform.localRotation=rotation;
            go.GetComponent<Renderer>().sharedMaterial = Surface(surface);
            var mesh = go.GetComponent<MeshFilter>().mesh; owned.Add(mesh);
            var v = mesh.vertices; var n = mesh.normals; var uv = mesh.uv;
            var texture=go.GetComponent<Renderer>().sharedMaterial.mainTexture;
            float verticalTile=2f*texture.height/texture.width;
            for (int i=0; i<uv.Length; i++)
            {
                var p = go.transform.localRotation*Vector3.Scale(v[i], size);
                var normal=go.transform.localRotation*n[i];
                // Adjacent wall pieces share one texture phase instead of restarting the brickwork at each grid cell.
                if(surface==0 || surface==KarenHarling)p+=centre;
                uv[i] = Mathf.Abs(normal.y)>0.5f ? new Vector2(p.x/2,p.z/verticalTile) : Mathf.Abs(normal.x)>0.5f ? new Vector2(p.z/2,p.y/verticalTile) : new Vector2(p.x/2,p.y/verticalTile);
                if(surface==6 && Mathf.Abs(n[i].y)<0.5f)
                {
                    float across=Mathf.Abs(n[i].x)>0.5f ? v[i].z : v[i].x;
                    // Use the original band only once across a corner trim, never across a broad wall face.
                    uv[i]=new Vector2(0.015f+(across+0.5f)*0.17f,p.y/verticalTile);
                }
            }
            mesh.uv = uv; return go;
        }
        // 1.0.5 (owner round 4): a merlon cell's merlons stood in the middle of the wall top, so a one-cell wall had no walk at all.
        // Each now stands on the cell's outer edge (the side facing out of the fort), 0.5 m deep, leaving 1.3 m to walk on.
        readonly List<Vector3Int> curtainMerlons=new List<Vector3Int>();
        // Two wall cells meeting only diagonally leave an open slit at the corner and a break in the walk: the outer of the two cells
        // between them becomes wall too (high if either wall is high).
        public int DiagonalFills { get; private set; }
        void FillDiagonalWallCorners()
        {
            System.Func<int,int,int> k=(x,z)=>x<0 || z<0 || x>=Plan.Width || z>=Plan.Depth ? -1 : Plan.Cells[z*Plan.Width+x];
            System.Func<int,bool> wall=v=>v>=10 && v<=13;
            for(int z=0;z+1<Plan.Depth;z++)
                for(int x=0;x<Plan.Width;x++)
                    foreach(int dx in new[]{1,-1})
                    {
                        int a=k(x,z),b=k(x+dx,z+1);if(!wall(a) || !wall(b))continue;
                        int p=k(x+dx,z),q=k(x,z+1);if(p!=0 || q!=0)continue;   // already joined (or something else there)
                        // the outer one: farther from the plan's middle
                        Vector3 cp=Cell(x+dx+0.5f,0,z+0.5f),cq=Cell(x+0.5f,0,z+1.5f);
                        bool useP=cp.sqrMagnitude>=cq.sqrMagnitude;int fx=useP ? x+dx : x,fz=useP ? z : z+1;
                        bool high=a==10 || a==12 || b==10 || b==12;
                        Plan.Cells[fz*Plan.Width+fx]=high ? 10 : 11;DiagonalFills++;
                    }
        }
        void CurtainMerlons()
        {
            foreach(var m in curtainMerlons)
            {
                bool low=m.y==1;float y=low ? 4.05f : 6.55f;Vector3 c=Cell(m.x+0.5f,y,m.z+0.5f);
                Vector3 outward=Vector3.zero;
                foreach(var d in new[]{Vector3Int.right,Vector3Int.left,new Vector3Int(0,0,1),new Vector3Int(0,0,-1)})
                {
                    int x=m.x+d.x,z=m.z+d.z;bool off=x<0 || z<0 || x>=Plan.Width || z>=Plan.Depth;
                    int k=off ? 0 : Plan.Cells[z*Plan.Width+x];if(k!=0)continue;
                    if(off || !InsideCourt(new Vector2Int(x,z))){outward=new Vector3(d.x,0,d.z);break;}
                }
                if(outward==Vector3.zero)continue;   // owner round 4: an inner row (no outer side) is walk, not parapet
                Vector3 at=c+outward*(S/2-0.25f);bool acrossX=Mathf.Abs(outward.x)>0;
                Box("Curtain merlon",at,acrossX ? new Vector3(0.5f,1.1f,0.86f) : new Vector3(0.86f,1.1f,0.5f),0);
            }
        }
        void CBox(string name, float x,float y,float z,float w,float h,float d,int material=0)
        { Box(name, Cell(x,y,z), new Vector3(w*S,h,d*S),material); }
        void Stairs(string name, Vector3 foot, Vector3 top, float width, int masonry = 0, int tread = 3)
        {
            NoteStair(foot,top,width);   // 1.0.4: its ends stay clear of props (FortStairClear.cs)
            Vector3 delta = top-foot; float rise = delta.y; delta.y=0;
            int count = Mathf.CeilToInt(rise/0.18f); float run = delta.magnitude/count;
            Quaternion rotation = Quaternion.LookRotation(delta);
            if(foot.y<0.06f)
                pavingCuts.Add(new Rect(Mathf.Min(foot.x,top.x)-(Mathf.Abs(delta.z)>0 ? width/2 : 0),Mathf.Min(foot.z,top.z)-(Mathf.Abs(delta.x)>0 ? width/2 : 0),Mathf.Abs(delta.x)+(Mathf.Abs(delta.z)>0 ? width : 0),Mathf.Abs(delta.z)+(Mathf.Abs(delta.x)>0 ? width : 0)));
            for (int i=0;i<count;i++)
            {
                float h = rise*(i+1)/count;
                var p=foot+delta*((i+0.5f)/count);
                Box(name+" masonry "+i,p+Vector3.up*((h-0.035f)/2),new Vector3(width,h-0.035f,run),masonry,null,rotation);
                Box(name+" tread "+i,p+Vector3.up*(h-0.0175f),new Vector3(width,0.035f,run),tread,null,rotation);
            }
        }
        void Tower(FortBuilding b)
        {
            if(Plan.Special=="Civita" && b.Kind==34){BellTower(b);return;}
            string style=StyleOf(b);
            if(style=="Square")SquareTower(b);else StyledTower(b,style);
        }
        void SquareTower(FortBuilding b)
        {
            float x=b.X+b.Width/2f, z=b.Z+b.Depth/2f;
            CBox("Tower masonry",x,2.95f,z,b.Width,6.1f,b.Depth);
            stringCourses[b]=Box("Tower string course",Cell(x,5.6f,z),new Vector3((b.Width+0.16f)*S,0.24f,(b.Depth+0.16f)*S),1);
            Corners(Cell(x,0,z),b.Width*S,b.Depth*S,6);
            // The open fighting deck meets the wall walk; taller corner piers distinguish the towers.
            foreach (float dx in new[]{-b.Width/2f+0.18f,b.Width/2f-0.18f})
                foreach (float dz in new[]{-b.Depth/2f+0.18f,b.Depth/2f-0.18f})
                    CBox("Tower corner pier",x+dx,6.95f,z+dz,0.4f,1.9f,0.4f,6);
            for(int i=0;i<b.Width;i++)
            {
                CBox("Tower merlon",b.X+i+0.5f,6.55f,b.Z+0.18f,0.5f,1.1f,0.36f);
                CBox("Tower merlon",b.X+i+0.5f,6.55f,b.Z+b.Depth-0.18f,0.5f,1.1f,0.36f);
            }
            for(int i=1;i<b.Depth-1;i++)
            {
                // East-facing openings connect both decks to the eastern wall walk.
                if (i != b.WestOpening) CBox("Tower merlon",b.X+0.18f,6.55f,b.Z+i+0.5f,0.36f,1.1f,0.5f);
                if (i != b.Depth/2) CBox("Tower merlon",b.X+b.Width-0.18f,6.55f,b.Z+i+0.5f,0.36f,1.1f,0.5f);
            }
        }
        void Gatehouse(FortBuilding b)
        {
            var p = Cell(b.X+b.Width/2f,0,b.Z+b.Depth/2f);
            var rotation=Quaternion.Euler(0,b.Yaw,0);
            bool turned=b.Yaw%180!=0, main=b.Step==Plan.MainGateStep;
            int width=turned ? b.Depth : b.Width;
            float w=width*S,d=(turned ? b.Width : b.Depth)*S,side=(w-3.6f)/2;
            Corners(p,b.Width*S,b.Depth*S,6);
            Box("Gatehouse west pier",p+rotation*new Vector3(-(w-side)/2,2.9f,0),new Vector3(side,6.2f,d),0,null,rotation);
            Box("Gatehouse east pier",p+rotation*new Vector3((w-side)/2,2.9f,0),new Vector3(side,6.2f,d),0,null,rotation);
            // Every main gate has a portcullis (0.9.0: towns too, worked from a winch on the gatehouse roof and opened by day).
            // 0.9.1 (owner): walled side gatehouses are closed too (FortGates.cs): towns get a town gate, dungeon forts a shut
            // portcullis or a nailed barrier; each has a ladder up its inner face.
            int sideKind=main ? 0 : SideGateKind(b);
            bool portcullis=main || sideKind==SideGatePortcullis || sideKind==SideGateTown;
            Vector3 inside=Vector3.zero,ladderTop=Vector3.one*1e4f;
            if(sideKind!=0){inside=InsideOf(p,rotation);ladderTop=SideGateLadderFoot(p,inside,w,d,side)+Vector3.up*6.2f;}
            Box("Gatehouse lintel",p+Vector3.up*(portcullis ? 4.5f : 5.2f),new Vector3(3.6f,portcullis ? 3 : 1.6f,d),1,null,rotation);
            if(b.DressedEntrance) PortalTrim(p+rotation*Vector3.back*(d/2),rotation,3.6f,portcullis ? 3 : 4.4f);
            for(int i=0;i<width;i++)
                foreach(float dz in new[]{-d/2+0.25f,d/2-0.25f})
                {
                    // 0.9.0: open only where a wall walk or the rampart stair comes onto the roof (was: always the 3 front-left).
                    Vector3 at=p+rotation*new Vector3((i+0.5f)*S-w/2,6.55f,dz),beyond=at+rotation*new Vector3(0,0,Mathf.Sign(dz)*(0.25f+S/2));
                    if(WalkCell(beyond) || Vector2.Distance(new Vector2(at.x,at.z),new Vector2(Plan.StairTop.x,Plan.StairTop.z))<1.5f)continue;
                    if(Vector2.Distance(new Vector2(at.x,at.z),new Vector2(ladderTop.x,ladderTop.z))<1.0f)continue;   // the side gate ladder comes up here
                    Box("Gatehouse battlement",at,new Vector3(0.9f,1.1f,0.5f),0,null,rotation);
                }
            if(sideKind!=0)SideGate(b,sideKind,p,inside,w,d,side);
            if(!main) return;
            Arrival=p+rotation*Vector3.back*(d/2+5);
            Courtyard=p+rotation*Vector3.forward*(d/2+3);
            ArrivalYaw=b.Yaw;TravelArrival=Arrival;
            gateGeometry = new GameObject("Portcullis").transform; gateGeometry.SetParent(transform,false);
            movingGeometry.Add(gateGeometry);
            gateGeometry.localPosition = p;gateGeometry.localRotation=rotation;
            for(int i=0;i<9;i++) Box("Iron upright",new Vector3(-1.6f+i*0.4f,1.4f,0),new Vector3(0.12f,2.8f,0.16f),4,gateGeometry);
            for(int i=0;i<4;i++) Box("Iron crossbar",new Vector3(0,0.4f+i*0.66f,0),new Vector3(3.6f,0.12f,0.18f),4,gateGeometry);
            GateObject = Box("Portcullis collision",new Vector3(0,1.4f,0),new Vector3(3.6f,2.8f,0.2f),4,gateGeometry);
            GateObject.GetComponent<Renderer>().enabled=false;
            Transform outerWheel,innerWheel;
            if(Plan.Town)
            {
                // One winch on the roof, beside the portcullis slot, facing into the fort.
                OuterHandle=null;
                Vector3 roofWinch=p+rotation*new Vector3(0,6.75f,d/2-1.1f);
                Box("Roof gate winch plinth",roofWinch+rotation*new Vector3(0,-0.56f,0.12f)+Vector3.down*0.0f,new Vector3(0.65f,0.42f,0.36f),1,null,rotation);
                InnerHandle=Winch("Roof gate winch",roofWinch,rotation,-1,out innerWheel);
                outerWheel=innerWheel;
            }
            else
            {
                OuterHandle=Winch("Outer gate winch",p+rotation*new Vector3(2.15f,1.4f,-d/2-0.25f),rotation,-1,out outerWheel);
                InnerHandle=Winch("Inner gate winch",p+rotation*new Vector3(2.15f,1.4f,d/2+0.25f),rotation,1,out innerWheel);
            }
            Gate = Session.AddMover("south-portcullis",0,4.2f,1.5f,0,false,
                h =>
                {
                    gateGeometry.localPosition=p+Vector3.up*(h*3/4.2f);
                    float turn=h/4.2f*540;
                    if(outerWheel!=innerWheel)outerWheel.localRotation=rotation*Quaternion.AngleAxis(turn,Vector3.forward);
                    innerWheel.localRotation=rotation*Quaternion.AngleAxis(-turn,Vector3.forward);
                },
                () => GateObject.GetComponent<Collider>().bounds.Intersects(GameManager.Instance.PlayerObject.GetComponent<CharacterController>().bounds));
            // Native sounds: the portcullis grates up and grinds down while the winch wheels ratchet.
            MotionSound(gateGeometry,Gate,4.2f,SoundClips.ActivateOpenGate,SoundClips.ActivateGrind);
            MotionSound(innerWheel,Gate,4.2f,SoundClips.ActivateRatchet,SoundClips.ActivateRatchet);
            if(outerWheel!=innerWheel)MotionSound(outerWheel,Gate,4.2f,SoundClips.ActivateRatchet,SoundClips.ActivateRatchet);
            InnerLever=Session.AddTrigger(InnerHandle,"inner-winch",false,()=>Gate.Toggle());
            if(Plan.Special=="MagesRetreat")
            {
                var emblem=DungeonArt.Texture("mages_guild_symbol");   // owner art (0.9.0), in the stone over the arch
                if(emblem!=null)Hang("mages_guild_symbol",emblem,p+rotation*new Vector3(0,5.95f,-d/2-0.04f),rotation*Vector3.back,1.4f);
            }
            if(Plan.Town){ gameObject.AddComponent<FortGateClock>().Level=this; return; }
            // Hostile forts bar the outside winch with nailed planks (Dungeon Systems barricade): break, pry or pick them off.
            OuterBarricade=Planks(p+rotation*new Vector3(2.15f,1.4f,-d/2-0.25f),rotation);
            OuterLever=Session.AddTrigger(OuterHandle,"outer-winch",false,()=>Gate.Toggle(),()=>OuterBarricade==null || OuterBarricade.IsBroken);
        }
        public DungeonBreakable OuterBarricade;
        // Three boards nailed across the front of a winch wheel (outside face), on two battens fixed to the masonry.
        DungeonBreakable Planks(Vector3 centre,Quaternion rotation)
        {
            var root=new GameObject("Outer winch planks");root.transform.SetParent(transform,false);
            root.transform.localPosition=centre+rotation*Vector3.back*0.52f;root.transform.localRotation=rotation;movingGeometry.Add(root.transform);
            var hit=root.AddComponent<BoxCollider>();hit.size=new Vector3(1.0f,0.95f,0.16f);
            foreach(float x in new[]{-0.44f,0.44f})   // battens run back to the wall face, clear of the wheel rim
                Box("Plank batten",new Vector3(x,0,0.405f),new Vector3(0.09f,0.95f,0.73f),2,root.transform).GetComponent<Collider>().enabled=false;
            float[] tilt={-12,0,14};
            for(int i=0;i<3;i++)
                Box("Nailed plank",new Vector3(0,-0.3f+i*0.3f,0),new Vector3(1.05f,0.2f,0.05f),2,root.transform,Quaternion.Euler(0,0,tilt[i]))
                    .GetComponent<Collider>().enabled=false;
            return Session.AddBarricade(root,"outer-winch-planks",4,8,"Planks are nailed across the gate winch.");
        }
        // A full-height curtain cell (its top is a wall walk) at this local point.
        bool WalkCell(Vector3 local)
        {
            int x=Mathf.FloorToInt((local.x+HalfX)/S),z=Mathf.FloorToInt((local.z+HalfZ)/S);
            if(x<0 || z<0 || x>=Plan.Width || z>=Plan.Depth)return false;
            int k=Plan.Cells[z*Plan.Width+x];return k==10 || k==12;
        }
        GameObject Winch(string name,Vector3 centre,Quaternion rotation,float facing,out Transform wheel)
        {
            Box(name+" mounting",centre-rotation*Vector3.forward*(0.12f*facing),new Vector3(0.65f,0.7f,0.36f),2,null,rotation);
            Vector3 hub=centre+rotation*Vector3.forward*(0.25f*facing);
            Box(name+" axle",centre+rotation*Vector3.forward*(0.16f*facing),new Vector3(0.12f,0.12f,0.24f),4,null,rotation)
                .GetComponent<Collider>().enabled=false;
            wheel=MovingPart(name+" wheel",hub);
            for(int i=0;i<10;i++)
            {
                var angle=Quaternion.AngleAxis(i*36,Vector3.forward);
                Box("Winch rim",angle*Vector3.up*0.32f,new Vector3(0.208f,0.076f,0.085f),4,wheel,angle)
                    .GetComponent<Collider>().enabled=false;
            }
            Box("Winch spoke",Vector3.zero,new Vector3(0.66f,0.075f,0.08f),2,wheel).GetComponent<Collider>().enabled=false;
            Box("Winch spoke",Vector3.zero,new Vector3(0.075f,0.66f,0.068f),2,wheel).GetComponent<Collider>().enabled=false;
            Box("Winch grip",new Vector3(0.31f,0,0.09f*facing),new Vector3(0.10f,0.10f,0.17f),2,wheel)
                .GetComponent<Collider>().enabled=false;
            var control=new GameObject(name);
            control.transform.SetParent(transform,false);
            control.transform.localPosition=hub;
            control.transform.localRotation=rotation;
            control.AddComponent<BoxCollider>().size=new Vector3(0.74f,0.74f,0.19f);
            return control;
        }
        void Keep(FortBuilding b)
        {
            if(Plan.KeepStyle=="RoundDonjon"){Donjon(b);return;}
            float x=b.X+b.Width/2f,z=b.Z+b.Depth/2f,w=b.Width*S,d=b.Depth*S;
            Vector3 p=Cell(x,0,z);
            bool karen = Plan.Special == "Karen";
            int wall = karen ? KarenHarling : 0;
            if (!karen) Corners(p,w,d,9);
            Box("Keep paving",p+Vector3.up*0.015f,new Vector3(w,0.09f,d),3);
            pavingCuts.Add(new Rect(p.x-w/2,p.z-d/2,w,d));
            int floors=KeepFloorCount;float roof=KeepLevel(floors);
            Box("Keep west wall",p+new Vector3(-w/2+0.35f,roof/2,0),new Vector3(0.7f,roof,d),wall);
            Box("Keep east wall",p+new Vector3(w/2-0.35f,roof/2,0),new Vector3(0.7f,roof,d),wall);
            Box("Keep north wall",p+new Vector3(0,roof/2,d/2-0.35f),new Vector3(w,roof,0.7f),wall);
            foreach(float side in new[]{-1f,1f}) Box("Keep entry pier",p+new Vector3(side*(w/4+0.75f),roof/2,-d/2+0.35f),new Vector3(w/2-1.5f,roof,0.7f),wall);
            Box("Keep entry lintel",p+new Vector3(0,(3.5f+roof)/2,-d/2+0.35f),new Vector3(3,roof-3.5f,0.7f),karen ? wall : 1);
            if(b.DressedEntrance) PortalTrim(p+Vector3.back*(d/2),Quaternion.identity,3,3.5f,karen ? KarenGold : 1);
            KeepFoot=p+new Vector3(-w/2+1.55f,0,-d/2+1.5f);
            var mid=p+new Vector3(-w/2+1.55f,4.6f,d/2-1.6f);
            // Two flights share the west strip, with the upper flight returning south on its east side.
            Stairs("Keep lower stair",KeepFoot,mid,1.55f);
            var upperStart=mid+Vector3.right*1.85f;
            KeepTop=p+new Vector3(-w/2+3.4f,9,-d/2+2);
            nobleStairFoot = upperStart;
            Stairs("Keep upper stair",upperStart,KeepTop,1.55f);
            // Taller keeps (0.8.0): further flights alternate between the west lane (north-bound) and the east lane.
            for(int f=3;f<=floors;f++)
            {
                Vector3 a=f%2==1 ? p+new Vector3(-w/2+1.55f,KeepLevel(f-1),-d/2+1.5f) : p+new Vector3(-w/2+3.4f,KeepLevel(f-1),d/2-1.6f);
                Vector3 b2=f%2==1 ? p+new Vector3(-w/2+1.55f,KeepLevel(f),d/2-1.6f) : p+new Vector3(-w/2+3.4f,KeepLevel(f),-d/2+2);
                Stairs("Keep stair "+f,a,b2,1.55f);KeepTop=b2;
                nobleStairFoot = a;
            }
            BuildKeepRooms(p,w,d,mid,upperStart);
            if (karen) { KarenRoof(p, w, d, roof); return; }
            Vector3 gap=WalkLadder(b,roof);
            if (!string.IsNullOrEmpty(Plan.DesertRoof)) BuildDesertKeep(p, w, d, roof);
            for(int i=0;i<b.Width;i++)
                foreach(float dz in new[]{-d/2+0.25f,d/2-0.25f})
                {
                    if (Plan.DesertRuin && (i + (dz < 0 ? 2 : 0)) % 4 >= 2) continue;
                    Vector3 at=p+new Vector3((i+0.5f)*S-w/2,roof+0.55f,dz);
                    if(Vector2.Distance(new Vector2(at.x,at.z),new Vector2(gap.x,gap.z))>0.6f)Box("Keep battlement",at,new Vector3(0.95f,1.1f,0.5f));
                }
            foreach(float dx in new[]{-w/2+0.25f,w/2-0.25f})
                for(int i=1;i<b.Depth-1;i++)
                {
                    if (Plan.DesertRuin && (i + (dx < 0 ? 1 : 0)) % 4 >= 2) continue;
                    Vector3 at=p+new Vector3(dx,roof+0.55f,(i+0.5f)*S-d/2);
                    if(Vector2.Distance(new Vector2(at.x,at.z),new Vector2(gap.x,gap.z))>0.6f)Box("Keep battlement",at,new Vector3(0.5f,1.1f,0.95f));
                }
        }
        // A wall walk that runs into a keep face (Applewick's north spur, 0.9.0): a short ladder from the walk up to the
        // roof, at the middle of where they meet. Returns the merlon spot left open above it (far away when there is none).
        public DungeonLadder KeepLadder { get; private set; }
        Vector3 WalkLadder(FortBuilding b,float roof)
        {
            System.Func<int,int,bool> walk=(x,z)=>x>=0 && z>=0 && x<Plan.Width && z<Plan.Depth && (Plan.Cells[z*Plan.Width+x]==10 || Plan.Cells[z*Plan.Width+x]==12);
            var faces=new[]{
                new{Face=Vector3.forward,Cells=Enumerable.Range(b.X,b.Width).Where(x=>walk(x,b.Z+b.Depth)).Select(x=>new Vector2(x+0.5f,b.Z+b.Depth)).ToList()},
                new{Face=Vector3.right,Cells=Enumerable.Range(b.Z+1,b.Depth-2).Where(z=>walk(b.X+b.Width,z)).Select(z=>new Vector2(b.X+b.Width,z+0.5f)).ToList()},
                new{Face=Vector3.left,Cells=Enumerable.Range(b.Z+1,b.Depth-2).Where(z=>walk(b.X-1,z)).Select(z=>new Vector2(b.X,z+0.5f)).ToList()}};
            foreach(var f in faces)
            {
                if(f.Cells.Count==0)continue;
                var c=f.Cells[f.Cells.Count/2];
                Vector3 foot=Cell(c.x,6.0f,c.y)+f.Face*0.05f;
                KeepLadder=DungeonLadder.Create(transform,foot,roof-6.0f+1.15f,Mathf.Atan2(f.Face.x,f.Face.z)*Mathf.Rad2Deg);
                return foot-f.Face*0.3f;
            }
            return Vector3.one*1e4f;
        }
        // Keep storeys: ground 0, floors every 4.4 m from 4.6; the roof is the top level.
        public bool IsConjurerKeep { get { return Plan.KeepStyle == "Conjurer"; } }
        public int KeepFloorCount { get { return Plan.KeepFloors<=0 ? 2 : Mathf.Clamp(Plan.KeepFloors,2,IsConjurerKeep ? 6 : 4); } }
        public static float KeepLevel(int k) { return k<=0 ? 0 : 0.2f+4.4f*k; }
        void Corners(Vector3 centre,float width,float depth,float height)
        {
            foreach(float dx in new[]{-width/2+0.08f,width/2-0.08f})
                foreach(float dz in new[]{-depth/2+0.08f,depth/2-0.08f})
                    Box("Banded corner stone",centre+new Vector3(dx,height/2,dz),new Vector3(0.34f,height,0.34f),6);
        }
        void Stockade(FortPath line)
        {
            Vector3 delta=line.End-line.Start;
            int bays=Mathf.CeilToInt(delta.magnitude/1.8f);
            Quaternion rotation=Quaternion.LookRotation(delta);
            for(int i=0;i<bays;i++)
                Box("Stockade stake",line.Start+delta*(i/(float)bays)+Vector3.up*1.3f,
                    new Vector3(0.28f,2.6f,0.28f),2,null,rotation);
            foreach(float y in new[]{0.58f,1.16f,1.74f,2.32f})
                Box("Stockade timber",(line.Start+line.End)/2+Vector3.up*y,
                    new Vector3(line.Width,0.57f,delta.magnitude),2,null,rotation);
        }
        void Path(Vector3 a,Vector3 b,float width)
        {
            if(a.x!=b.x && a.z!=b.z)throw new ArgumentException("Use a shared corner for perpendicular path pieces.");
            paving.Add(new Rect(Mathf.Min(a.x,b.x)-width/2,Mathf.Min(a.z,b.z)-width/2,Mathf.Abs(a.x-b.x)+width,Mathf.Abs(a.z-b.z)+width));
        }
        public const float PavingDepth=0.6f;
        public const int HallKind=700;
        void BuildPaths()
        {
            if(paving.Count==0)return;   // 1.0.5: Daedric ruins and orc holds have no paths
            var texture=Surface(3).mainTexture;
            var mesh=DungeonPaving.Build(paving.ToArray(),pavingCuts.ToArray(),0.06f,PavingDepth,new Vector2(2,2f*texture.height/texture.width));
            owned.Add(mesh);
            var go=new GameObject("Courtyard joined paving");go.transform.SetParent(transform,false);
            go.AddComponent<MeshFilter>().sharedMesh=mesh;go.AddComponent<MeshRenderer>().sharedMaterial=Surface(3);go.AddComponent<MeshCollider>().sharedMesh=mesh;
        }
        public void MatchGround(DaggerfallLocation location)
        {
            var terrainObject=GameManager.Instance.StreamingWorld.GetTerrainFromPixel(location.Summary.MapPixelX,location.Summary.MapPixelY);
            if(terrainObject==null)throw new InvalidOperationException("Missing fort terrain");
            var terrain=terrainObject.GetComponent<DaggerfallTerrain>();
            // A swimmer's temporary water tile must not be copied into the permanent ground match.
            var swim=GetComponentInChildren<FortMoatSwim>();if(swim!=null)swim.Restore();
            var original=(Color32[])terrain.TileMap.Clone();
            var land = naturalGround == null ? null : new int[4];
            // Match the ground beneath the fort to its adjoining wilderness (the fort block's tiles; 56-71 for a centred fort).
            var t0=FortMod.FortTile(location.Summary.LegacyLocation);int x0=t0.x,z0=t0.y,x1=x0+16,z1=z0+16;
            // 0.26.0 (owner): copy natural ground only. A city's roads (record 46) run beside a city fort's block, and copying them made
            // the whole block one big paved square. Walk on outward past road tiles; dirt gets grass patches where grass grows nearby.
            Func<Color32,bool> natural=t=>{int r=t.r>>2;return r>=1 && r<=3;};
            bool grassNear=false;
            for(int z=Math.Max(0,z0-6);z<Math.Min(128,z1+6);z++)for(int x=Math.Max(0,x0-6);x<Math.Min(128,x1+6);x++)
                if((x<x0||x>=x1||z<z0||z>=z1) && original[x+z*128].r>>2==2)grassNear=true;
            bool ringed=CityFort;   // a path round the block's edge and out from the gate, as at a town's walls
            Vector3 gateOut=Arrival-Courtyard;gateOut.y=0;gateOut.Normalize();
            for(int z=z0;z<z1;z++)for(int x=x0;x<x1;x++)
            {
                int sx=x,sz=z,nearest=Math.Min(Math.Min(x-(x0-1),x1-x),Math.Min(z-(z0-1),z1-z));
                int dx=0,dz=0;
                if(x-(x0-1)==nearest){sx=x0-1;dx=-1;}else if(x1-x==nearest){sx=x1;dx=1;}else if(z-(z0-1)==nearest){sz=z0-1;dz=-1;}else{sz=z1;dz=1;}
                var tile=original[sx+sz*128];
                for(int step=0;step<8 && !natural(tile);step++){sx=Mathf.Clamp(sx+dx,0,127);sz=Mathf.Clamp(sz+dz,0,127);tile=original[sx+sz*128];}
                if(!natural(tile))tile=new Color32((byte)(1<<2),tile.g,tile.b,tile.a);
                if(tile.r>>2==1 && grassNear && Mathf.PerlinNoise(x*0.31f+LocationId%97,z*0.31f)>0.58f)tile=new Color32((byte)(2<<2),tile.g,tile.b,tile.a);
                if(ringed)
                {
                    bool edge=x==x0||x==x1-1||z==z0||z==z1-1;
                    // The gate path: tiles on the line from the arrival point straight out to the block's edge.
                    Vector3 local=new Vector3((x-x0-8+0.5f)*RMBLayout.RMBTileSide,0,(z-z0-8+0.5f)*RMBLayout.RMBTileSide)-new Vector3(Arrival.x,0,Arrival.z);
                    float along=Vector3.Dot(local,gateOut),across=(local-gateOut*along).magnitude;
                    if(edge || along>-1 && across<RMBLayout.RMBTileSide*0.6f)tile=new Color32((byte)(46<<2),tile.g,tile.b,tile.a);
                }
                terrain.TileMap[x+z*128]=tile;
                int record = tile.r >> 2;
                if (land != null && record >= 1 && record <= 3) land[record]++;
                if(terrain.MapData.tilemapSamples!=null)
                    terrain.MapData.tilemapSamples[z,x]=(byte)((tile.r>>2)|((tile.r&1)!=0 ? 64 : 0)|((tile.r&2)!=0 ? 128 : 0));
            }
            var map=(Texture2D)typeof(DaggerfallTerrain).GetField("tileMapTexture",BindingFlags.Instance|BindingFlags.NonPublic).GetValue(terrain);
            map.SetPixels32(terrain.TileMap);map.Apply(false);
            if(Plan.Special=="Civita")CarveMesa(terrain.GetComponent<Terrain>());
            ShapeScenarioTerrain(terrain.GetComponent<Terrain>());   // 0.20.0: peak, cliff or dune drifts
            if (land != null)
            {
                int record = Enumerable.Range(1, 3).OrderByDescending(i => land[i]).First();
                if (record != naturalGroundRecord) { naturalGroundRecord = record; naturalGroundArchive = -1; }
            }
            DigMoat(terrain.GetComponent<Terrain>());
            CoverMoat(terrain.GetComponent<Terrain>());
            DressExterior(terrain);
            DressOutside(terrain.GetComponent<Terrain>());   // 0.19.0 (FortOutside.cs)
            PlaceExteriorTraps();
        }
        void DressExterior(DaggerfallTerrain terrain)
        {
            exteriorTerrain=terrain;fringeSeason=DaggerfallUnity.Instance.WorldTime.Now.SeasonValue;
            var terrainClimate = MapsFile.GetWorldClimateSettings(terrain.MapData.worldClimate);
            if (naturalGround != null)
            {
                // Match TerrainMaterialProvider's snow rule, including temperate climates using mountain archives.
                int groundArchive = terrainClimate.GroundArchive;
                if (terrainClimate.ClimateType != DFLocation.ClimateBaseType.Desert && fringeSeason == DaggerfallDateTime.Seasons.Winter)
                    groundArchive++;
                if (naturalGroundArchive != groundArchive)
                {
                    var oldTexture = naturalGround.mainTexture;
                    if (oldTexture != null && owned.Remove(oldTexture)) Destroy(oldTexture);   // an HD pack's texture is not ours
                    bool imported; var texture = DungeonArt.Vanilla(groundArchive, naturalGroundRecord, -1, out imported);
                    if (!imported)
                    {
                        texture.wrapMode = TextureWrapMode.Repeat; texture.filterMode = DaggerfallUnity.Instance.MaterialReader.MainFilterMode;   // pixels like the terrain beside it
                        owned.Add(texture);
                    }
                    naturalGround.mainTexture = texture;
                    naturalGroundArchive = groundArchive;
                }
            }
            int archive=ClimateSwaps.GetNatureArchive(terrainClimate.NatureSet,fringeSeason);
            if(fringe!=null && fringe.TextureArchive==archive)return;
            bool created=fringe==null;
            if(created)
            {
                fringe=GameObjectHelper.CreateBillboardBatchGameObject(archive,transform);
                fringe.RandomStartFrame=false;
            }
            else { fringe.Clear();fringe.SetMaterial(archive); }
            owned.Add(fringe.GetComponent<Renderer>().sharedMaterial);
            var ground=terrain.GetComponent<Terrain>();
            foreach(var item in Plan.Scenery)
            {
                Vector3 world=transform.TransformPoint(item.Position);
                // Sample the real adjoining terrain rather than carrying the fort's level foundation into the landscape.
                world.y=MoatGroundWorldY(world,ground.SampleHeight(world)+ground.transform.position.y)-0.04f;   // 0.18.0: not down in a dug moat bank
                fringe.AddItem(item.Record,transform.InverseTransformPoint(world));
            }
            fringe.Apply();fringe.name="Fort exterior nature";
            SettleRmbOutside(ground);   // 1.0.5: outside rocks and mounds on the real ground (FortRmb.cs)
            if(created)owned.Add(fringe.GetComponent<MeshFilter>().sharedMesh);
        }
        void LateUpdate()
        {
            if(exteriorTerrain!=null && fringeSeason!=DaggerfallUnity.Instance.WorldTime.Now.SeasonValue)DressExterior(exteriorTerrain);
        }
        GameObject DetModel(string file,Vector3 floor,float width,float yaw=0,string materialAsset="medium_tent_1.mat")
        {
            var prefab=Host.Det.GetAsset<GameObject>(file);
            if(prefab==null) throw new InvalidOperationException("Missing DET model "+file);
            var go=Instantiate(prefab); go.name="Rookwatch "+file; go.transform.SetParent(transform,false);
            go.transform.localPosition=Vector3.zero;go.transform.localRotation=Quaternion.Euler(0,yaw,0);
            var renderers=go.GetComponentsInChildren<Renderer>();
            if(renderers.Length==0) throw new InvalidOperationException("DET model has no renderers: "+file);
            // DET supplies raw FBX meshes without material bindings; use its cloth with DFU's native shader.
            var cloth=Host.Det.GetAsset<Material>(materialAsset);
            if(cloth==null || cloth.mainTexture==null)throw new InvalidOperationException("Missing DET cloth "+materialAsset);
            var material=new Material(Shader.Find("Daggerfall/Default"));material.mainTexture=cloth.mainTexture;owned.Add(material);
            foreach(var renderer in renderers)renderer.sharedMaterials=Enumerable.Repeat(material,renderer.sharedMaterials.Length).ToArray();
            Bounds bounds=renderers[0].bounds;foreach(var r in renderers) bounds.Encapsulate(r.bounds);
            go.transform.localScale*=width/Mathf.Max(bounds.size.x,bounds.size.z);
            bounds=renderers[0].bounds;foreach(var r in renderers) bounds.Encapsulate(r.bounds);
            go.transform.position+=transform.TransformPoint(floor)-new Vector3(bounds.center.x,bounds.min.y,bounds.center.z);
            DetProps++;return go;
        }
        void Canopy(Vector3 p)
        {
            var cover=DetModel("canopy_cover_0.fbx",p,5.8f);
            cover.transform.localScale=Vector3.Scale(cover.transform.localScale,new Vector3(1,0.45f,1));
            var cloth=cover.GetComponentsInChildren<Renderer>();
            Bounds bounds=cloth[0].bounds;foreach(var r in cloth)bounds.Encapsulate(r.bounds);
            cover.transform.position+=Vector3.up*(Point(0,p.y+3.1f,0).y-bounds.max.y);
            bounds=cloth[0].bounds;foreach(var r in cloth)bounds.Encapsulate(r.bounds);
            var min=transform.InverseTransformPoint(bounds.min);var max=transform.InverseTransformPoint(bounds.max);
            float left=min.x+0.25f,right=max.x-0.25f,front=min.z+0.25f,back=max.z-0.25f;
            foreach(float x in new[]{left,right})foreach(float z in new[]{front,back})
                Box("Smithy timber post",new Vector3(x,p.y+1.45f,z),new Vector3(0.18f,2.9f,0.18f),2);
            foreach(float z in new[]{front,back})
                Box("Smithy roof beam",new Vector3((left+right)/2,p.y+2.99f,z),new Vector3(right-left+0.18f,0.18f,0.18f),2);
            foreach(float x in new[]{left,right})
            {
                Box("Smithy roof rail",new Vector3(x,p.y+2.99f,(front+back)/2),new Vector3(0.18f,0.18f,back-front-0.18f),2);
                foreach(float z in new[]{front,back})
                {
                    Vector3 a=new Vector3(x,p.y+2.25f,z),b=new Vector3(x+(x==left ? 0.65f : -0.65f),p.y+2.88f,z);
                    Box("Smithy knee brace",(a+b)/2,new Vector3(0.12f,0.12f,(b-a).magnitude),2,null,Quaternion.LookRotation(b-a));
                }
            }
        }
        void Smithy(Vector3 p)
        {
            Canopy(p);
            Box("Cold forge hearth",p+new Vector3(1.6f,0.5f,2.1f),new Vector3(1.5f,1,1.5f),1);
            Box("Forge chimney",p+new Vector3(1.6f,1.9f,2.95f),new Vector3(0.7f,3.8f,0.6f));
            var basePoint=p+new Vector3(-1,0,0);
            Box("Anvil base",basePoint+Vector3.up*0.35f,new Vector3(0.8f,0.7f,0.65f),2);
            foreach(float z in new[]{-0.331f,0.331f})
                Box("Anvil stump iron strap",basePoint+new Vector3(0,0.48f,z),new Vector3(0.8f,0.07f,0.025f),4);
            Anvil(basePoint+Vector3.up*0.7f);
            Box("Smith hammer handle",p+new Vector3(0.6f,1.03f,2.0f),new Vector3(0.65f,0.06f,0.06f),2);
            Box("Smith hammer head",p+new Vector3(0.9f,1.10f,2.0f),new Vector3(0.16f,0.2f,0.28f),4);
        }
        void Anvil(Vector3 p)
        {
            var vertices=new List<Vector3>();var triangles=new List<int>();
            Action<Vector3,Vector3,Vector3,Vector3> quad=(a,b,c,d)=>
            {
                int i=vertices.Count;vertices.AddRange(new[]{a,b,c,d});triangles.AddRange(new[]{i,i+1,i+2,i,i+2,i+3});
            };
            float[] heights={0,0.09f,0.13f,0.30f,0.43f,0.47f};
            float[] lengths={0.9f,0.9f,0.4f,0.5f,1.05f,1.05f}, widths={0.52f,0.52f,0.24f,0.28f,0.38f,0.38f};
            var rings=new List<Vector3[]>();
            for(int i=0;i<heights.Length;i++)
                rings.Add(new[]{new Vector3(-lengths[i]/2,heights[i],-widths[i]/2),new Vector3(-lengths[i]/2,heights[i],widths[i]/2),new Vector3(lengths[i]/2,heights[i],widths[i]/2),new Vector3(lengths[i]/2,heights[i],-widths[i]/2)});
            for(int i=1;i<rings.Count;i++)for(int j=0;j<4;j++)quad(rings[i-1][j],rings[i-1][(j+1)%4],rings[i][(j+1)%4],rings[i][j]);
            var face=rings[rings.Count-1];quad(face[0],face[1],face[2],face[3]);
            // Tapered octagonal horn rises slightly towards its tip; the heel and striking face stay flat.
            Vector3[] previous=null;
            for(int ring=0;ring<3;ring++)
            {
                float[] x={-0.52f,-0.74f,-1.03f},y={0.36f,0.40f,0.43f},ry={0.1f,0.07f,0.015f},rz={0.16f,0.1f,0.015f};
                var points=new Vector3[8];
                for(int j=0;j<8;j++)
                {
                    float angle=j*Mathf.PI/4;points[j]=new Vector3(x[ring],y[ring]+Mathf.Cos(angle)*ry[ring],Mathf.Sin(angle)*rz[ring]);
                }
                if(previous!=null)for(int j=0;j<8;j++)quad(previous[j],previous[(j+1)%8],points[(j+1)%8],points[j]);
                previous=points;
            }
            for(int j=1;j<7;j++)
            {
                int i=vertices.Count;vertices.AddRange(new[]{previous[0],previous[j],previous[j+1]});triangles.AddRange(new[]{i,i+1,i+2});
            }
            var mesh=new Mesh();mesh.name="Forged anvil with horn and waist";mesh.SetVertices(vertices);mesh.SetTriangles(triangles,0);
            mesh.uv=vertices.Select(v=>new Vector2(v.x,v.y+v.z)).ToArray();mesh.RecalculateNormals();mesh.RecalculateBounds();owned.Add(mesh);
            var go=new GameObject("Iron anvil");go.transform.SetParent(transform,false);go.transform.localPosition=p;
            go.AddComponent<MeshFilter>().sharedMesh=mesh;go.AddComponent<MeshRenderer>().sharedMaterial=Surface(4);
            var collider=go.AddComponent<BoxCollider>();collider.center=new Vector3(-0.25f,0.235f,0);collider.size=new Vector3(1.56f,0.47f,0.52f);
        }
        void Furnish()
        {
            // Reuse the fletcher and stockpile; the other utility plots remain open terrain.
            foreach(var b in Plan.Buildings.Where(b=>b.Kind==51 || b.Kind==60))
            {
                float x=b.X+b.Width/2f,z=b.Z+b.Depth/2f;
                CBox("Abandoned utility foundation",x,0.02f,z,b.Width-0.15f,0.2f,b.Depth-0.15f,1);
                pavingCuts.Add(new Rect((b.X+0.075f)*S-HalfX,(b.Z+0.075f)*S-HalfZ,(b.Width-0.15f)*S,(b.Depth-0.15f)*S));
                if(b.Kind==51)
                {
                    Vector3 p=Cell(x,0.12f,z);
                    Smithy(p);
                }
                if(b.Kind==60)
                    for(int i=0;i<5;i++) Box("Abandoned supply crate",Cell(b.X+0.8f+i%3*1.2f,0.65f,b.Z+0.8f+i/3*1.4f),new Vector3(1,1,1),2);
            }
            DetModel("tent_tiny.fbx",Plan.Tent,3.5f,180);
        }
        void PortalTrim(Vector3 mouth, Quaternion rotation, float width, float height, int surface = 1)
        {
            if (!string.IsNullOrEmpty(Plan.DesertPalette)) { DesertPortal(mouth, rotation, width, height); return; }
            foreach(float side in new[]{-1f,1f})
            {
                var jamb=Box("Dressed portal jamb",mouth+rotation*new Vector3(side*(width/2+0.16f),height/2,-0.07f),
                    new Vector3(0.32f,height,0.24f),surface,null,rotation);
                jamb.GetComponent<Collider>().enabled=false;
            }
            var lintel=Box("Dressed portal lintel",mouth+rotation*new Vector3(0,height+0.13f,-0.07f),
                new Vector3(width+0.64f,0.26f,0.26f),surface,null,rotation);
            lintel.GetComponent<Collider>().enabled=false;
        }
        void Decorate()
        {
            if(Plan.Decorations==null || Plan.Decorations.Length==0)return;
            var root=new GameObject("Fort decorations").transform;
            root.SetParent(transform,false);
            HashSet<int> dropped;var onDeck=FitTowerProps(out dropped);
            for(int index=0;index<Plan.Decorations.Length;index++)
            {
                var item=Plan.Decorations[index];
                if(SoldierSlots().Contains(index))continue;  // a soldier (Daggerfall or Mages Guild) stands here instead (FortSoldiers.cs)
                if(dropped.Contains(index))continue;
                if(item.Archive==OrcWomanArchive && item.Record==OrcWomanRecord)continue;  // she sits inside the orc keep now (FortRooms.cs)
                Vector3 shift;Vector3 position=item.Position+(onDeck.TryGetValue(index,out shift) ? shift : Vector3.zero);
                GameObject prop;float? bannerTop=null;int ropesBefore=CorpseRopes.Count;
                if(!string.IsNullOrEmpty(item.BannerMaterial))
                {
                    prop=DetModel("base_banner.fbx",item.Position,item.Width,item.Yaw,item.BannerMaterial);
                    float top=prop.GetComponentsInChildren<Renderer>().Max(r=>r.bounds.max.y)-transform.position.y;bannerTop=top;
                    var mount=Box("Banner crossbar",new Vector3(item.Position.x,top-0.035f,item.Position.z),
                        new Vector3(item.Width+0.24f,0.10f,0.13f),2,root,Quaternion.Euler(0,item.Yaw,0));
                    mount.GetComponent<Collider>().enabled=false;
                    // 0.9.0: owner art from Dungeon Systems replaces the cloth by occupant (kept as DET cloth until bundled).
                    var art=BannerArt(index);var picture=art==null ? null : DungeonArt.Texture(art);
                    if(picture!=null)
                    {
                        // Hanging corpses (owner): no wooden bar above them.
                        if(art.StartsWith("undead_banner")){mount.GetComponent<Renderer>().enabled=false;Destroy(mount);}
                        foreach(var r in prop.GetComponentsInChildren<Renderer>())r.enabled=false;
                        foreach(var c in prop.GetComponentsInChildren<Collider>())c.enabled=false;
                        Destroy(prop);
                        prop=Hang(art,picture,new Vector3(item.Position.x,top-0.07f,item.Position.z),Quaternion.Euler(0,item.Yaw,0)*Vector3.forward,item.Width);
                        if(art.StartsWith("undead_banner") && !PinToWall(prop))continue;   // no wall to pin it to: not hung
                    }
                }
                else if(item.Model!=0)
                {
                    prop=PlaceModel(item.Name,item.Model,item.Position,item.Width,item.Yaw,root);
                }
                else
                {
                    prop=PlaceFlat(item.Name,item.Archive,item.Record,position,root);
                }
                prop.name=item.Name;
                prop.transform.SetParent(root,true);
                if(bannerTop.HasValue)
                {
                    // 0.9.0: banners stir in the wind; a corpse on a rope turns slowly, one against a wall barely moves.
                    Vector3 facing=Quaternion.Euler(0,item.Yaw,0)*Vector3.forward;
                    bool corpse=ArtHangings.Any(a=>a.Key!=null && a.Key.gameObject==prop && a.Value.StartsWith("undead_banner"));
                    if(CorpseRopes.Count>ropesBefore)AddSway(prop,prop.transform.position,Vector3.up,14,9);
                    else if(corpse)AddSway(prop,prop.transform.position,prop.transform.forward,1.2f,7);
                    else AddSway(prop,transform.TransformPoint(new Vector3(item.Position.x,bannerTop.Value,item.Position.z)),facing,2.5f,5,banner:true);
                }
                if(item.Faction!=0 && item.Model==0 && string.IsNullOrEmpty(item.BannerMaterial)) { MakeTalkable(prop,item,index); continue; }
                foreach(var collider in prop.GetComponentsInChildren<Collider>())collider.enabled=false;
            }
        }
        // Raised prop flats belong to the nearest tower deck. The generated lookout groups were laid out from a fixed offset
        // and can hang past the deck edge, so each tower's group moves as one block inside the merlons. Ballista towers
        // stay bare: the firing step and the seat circle fill their deck.
        public Dictionary<int,Vector3> FitTowerProps(out HashSet<int> dropped)
        {
            var shifts=new Dictionary<int,Vector3>();dropped=new HashSet<int>();
            var towers=Plan.Buildings.Where(b=>b.Kind>=30 && b.Kind<=34).ToList();var armed=BallistaTowers();
            var groups=new Dictionary<FortBuilding,List<int>>();
            for(int i=0;i<Plan.Decorations.Length;i++)
            {
                var d=Plan.Decorations[i];
                if(d.Position.y<3 || d.Model!=0 || !string.IsNullOrEmpty(d.BannerMaterial) || d.Faction!=0)continue;
                // 0.21.0 (owner playtest, Fort Oakpale): a timber fort builds no stone towers, so raised lookout props hung in the air
                // beside the palisade towers (often over 2 m from the old footprint); its tower platforms belong to the archers.
                if(Timber){dropped.Add(i);continue;}
                FortBuilding owner=null;float best=2;   // within 2 m of a tower's footprint
                foreach(var t in towers)
                {
                    Vector3 c=Cell(t.X+t.Width/2f,0,t.Z+t.Depth/2f);
                    float outside=Mathf.Max(Mathf.Abs(d.Position.x-c.x)-t.Width*S/2,Mathf.Abs(d.Position.z-c.z)-t.Depth*S/2);
                    if(outside<best){best=outside;owner=t;}
                }
                if(owner==null)continue;
                List<int> list;if(!groups.TryGetValue(owner,out list))groups[owner]=list=new List<int>();list.Add(i);
            }
            foreach(var pair in groups)
            {
                var t=pair.Key;var items=pair.Value.Select(i=>Plan.Decorations[i].Position).ToList();
                if(armed.Contains(t)){dropped.UnionWith(pair.Value);continue;}
                Vector3 c=Cell(t.X+t.Width/2f,0,t.Z+t.Depth/2f);float hx=DeckHalf(t,true),hz=DeckHalf(t,false);
                var shift=new Vector3(Fit(items.Min(p=>p.x),items.Max(p=>p.x),c.x-hx,c.x+hx),0,Fit(items.Min(p=>p.z),items.Max(p=>p.z),c.z-hz,c.z+hz));
                foreach(int i in pair.Value)shifts[i]=shift;
            }
            return shifts;
        }
        // The shift that brings lo..hi inside min..max (centred when it cannot fit).
        static float Fit(float lo,float hi,float min,float max)
        {
            if(hi-lo>max-min)return (min+max-lo-hi)/2;
            return lo<min ? min-lo : hi>max ? max-hi : 0;
        }
        void BatchStone()
        {
            foreach(var material in surfaces.Values)
            {
                var renderers=GetComponentsInChildren<MeshRenderer>().Where(r=>r.enabled && r.sharedMaterial==material && !movingGeometry.Any(m=>r.transform.IsChildOf(m))).ToArray();
                if(renderers.Length==0)continue;
                var combine=renderers.Select(r=>new CombineInstance{mesh=r.GetComponent<MeshFilter>().sharedMesh,transform=transform.worldToLocalMatrix*r.transform.localToWorldMatrix}).ToArray();
                var mesh=new Mesh();mesh.indexFormat=UnityEngine.Rendering.IndexFormat.UInt32;mesh.CombineMeshes(combine);owned.Add(mesh);
                var go=new GameObject("Fort masonry batch");go.transform.SetParent(transform,false);go.AddComponent<MeshFilter>().sharedMesh=mesh;go.AddComponent<MeshRenderer>().sharedMaterial=material;
                foreach(var r in renderers)r.enabled=false;
            }
        }
        public void Build(FortMod host,DaggerfallLocation location,string asset)
        {
            var watch=System.Diagnostics.Stopwatch.StartNew();
            Host=host;climate=location.Summary.Climate;RegionName=location.Summary.RegionName;
            LocationId=FortMod.FortKey(location.Summary.LegacyLocation.Exterior.RecordElement.Header.LocationId);
            mapId=location.Summary.MapID;locationIndex=location.Summary.LegacyLocation.LocationIndex;
            MapPixel=new Vector2Int(location.Summary.MapPixelX,location.Summary.MapPixelY);
            dungeonType=location.Summary.LegacyLocation.MapTableData.DungeonType;
            Plan=(FortPlan)SaveLoadManager.Deserialize(typeof(FortPlan),host.Assets.GetAsset<TextAsset>(asset).text);
            // 1.0 fix: Forts 200 plans write "no Redguard patrols" as an empty list; read as patrols it left 50 forts without a garrison
            // and with Redguard gate guards. Empty means none.
            if(Plan!=null && Plan.RedguardPatrols!=null && Plan.RedguardPatrols.Length==0)Plan.RedguardPatrols=null;
            // 0.20.0: what holds the walls may differ from what lives below (the location's type is the cellar's).
            if(!string.IsNullOrEmpty(Plan.SurfaceType))dungeonType=(DFRegion.DungeonTypes)Enum.Parse(typeof(DFRegion.DungeonTypes),Plan.SurfaceType);
            if(Plan==null || Plan.Width<1 || Plan.Width>54 || Plan.Depth<1 || Plan.Depth>54 ||
                Plan.Cell!=1.8f || Plan.Cells==null || Plan.Cells.Length!=Plan.Width*Plan.Depth ||
                Plan.Buildings==null || Plan.Buildings.Count(b=>b.Kind>=40 && b.Kind<=43 && b.Step==Plan.MainGateStep)!=1 ||
                Plan.Paths==null || Plan.Scenery==null || Plan.Enemies==null || Plan.Chests==null ||
                string.IsNullOrWhiteSpace(Plan.SessionId) || Plan.LandingDepth<=0 ||
                Plan.Scenery.Any(item=>item.Record<1 || item.Record>31))
                throw new ArgumentException("Invalid fort blueprint: "+asset);
            // 0.9.1 (owner): the kneeling DET Argonian (10014/1) at a market table becomes the vanilla tavern woman 182/20
            // (Fort Bodius's throne venerant is placed apart and keeps her pose).
            if(Plan.Decorations!=null)foreach(var d in Plan.Decorations)if(d.Archive==10014 && d.Record==1 && d.Faction==FortStallKeeper.Merchants){d.Archive=182;d.Record=20;}
            Session=DungeonSystemsMod.Instance.Open(gameObject,Plan.SessionId);
            if (Plan.Special == "Divia") transform.localPosition += Vector3.up * DiviaHeight;
            PlanScenario();   // 0.20.0: Fort Hasal's summit stands on its raised peak
            if(Plan.Special=="Civita")CivitaOpenSides();
            PlanKarisGarden();   // 0.20.0: Fort Karis's walled maze garden (FortMaze.cs)
            bool daedric=Plan.Scenario=="Daedric";
            if(daedric)DaedricPlan();   // 1.0.5 (owner): Daedric ruins are built apart (FortDaedric.cs)
            bool orcHold=Plan.Scenario=="OrcHold";
            if(orcHold)OrcPlan();   // 1.0.5 (owner): orc holds too (FortOrcHold.cs)
            if(!Timber && !daedric)PlanSecondEntrance();   // 0.9.0: opens a breach or postern cell before the curtain is built (FortAtmosphere.cs)
            PlanRampart();   // 0.19.0: a rotten stretch of wall walk is left out of the curtain runs (FortAmbush.cs)
            if(Plan.BoundaryTrim)Corners(Vector3.zero,Plan.Width*S,Plan.Depth*S,6);
            if(!daedric && !orcHold)FillDiagonalWallCorners();   // 1.0.5 (owner round 4): no slit where two walls touch only at a corner
            // Horizontal runs preserve every AIV wall cell while reducing collider and renderer counts.
            for(int z=0;z<Plan.Depth;z++)
                for(int x=0;x<Plan.Width;x++)
                {
                    int kind=Plan.Cells[z*Plan.Width+x];if(kind<10 || kind>13 || RottenWalkCell(x,z) || Timber || daedric)continue;
                    bool low=kind==11 || kind==13;
                    int start=x;while(x+1<Plan.Width && Plan.Cells[z*Plan.Width+x+1]==kind && !RottenWalkCell(x+1,z))x++;
                    CBox("AIV curtain wall",(start+x+1)/2f,low ? 1.65f : 2.9f,z+0.5f,x-start+1,low ? 3.7f : 6.2f,1);
                    if(kind==12 || kind==13)
                        for(int i=start;i<=x;i++) curtainMerlons.Add(new Vector3Int(i,low ? 1 : 0,z));   // 1.0.5: placed once the courtyard is known
                }
            if(daedric)DaedricStructures();
            else if(orcHold)OrcStructures();
            else foreach(var b in Plan.Buildings)
                if(b.Kind>=30 && b.Kind<=34){if(!Timber)Tower(b);}else if(b.Kind>=40 && b.Kind<=43)Gatehouse(b);else if(b.Kind==38)Keep(b);else if(b.Kind==HallKind)Hall(b);
            CurtainMerlons();   // 1.0.5 (owner): on the wall's outer edge, the walk free behind them
            if(Plan.Stockades!=null && !orcHold)
                foreach(var line in Plan.Stockades) Stockade(line);
            BuildMoat();
            StairFoot=Plan.StairFoot;StairTop=Plan.StairTop;
            if(!Timber && !daedric){   // 0.20.0: a timber fort's walk is the palisade's, reached by its ladders
            Stairs("West wall stair",StairFoot,StairTop,2.4f);
            float landingDepth=Plan.LandingDepth;
            Vector3 stairDirection=StairTop-StairFoot;
            stairDirection.y=0;
            Box("Rampart stair landing",StairTop+stairDirection.normalized*(landingDepth/2)-Vector3.up*0.15f,
                new Vector3(3.6f,0.3f,landingDepth),1,null,Quaternion.LookRotation(stairDirection));
            // Solid masonry under the landing joins the last step to the wall face (no open slot beneath the landing).
            Box("Rampart stair landing pier",new Vector3(StairTop.x,0,StairTop.z)+stairDirection.normalized*(landingDepth/2)+Vector3.up*((StairTop.y-0.3f)/2),
                new Vector3(3.6f,StairTop.y-0.3f,landingDepth),0,null,Quaternion.LookRotation(stairDirection));
            }
            foreach(var path in Plan.Paths) Path(path.Start,path.End,path.Width);
            if(Plan.AuthoredYard)
            {
                if(Plan.BuildingFloors!=null)pavingCuts.AddRange(Plan.BuildingFloors);
                SpreadKeepApron();   // 1.0.5 (owner): smithy, camp, feature and dressing off the keep's front (FortApron.cs)
                if(Plan.Camps!=null)
                    foreach(Vector3 camp in Plan.Camps) DetModel("tent_tiny.fbx",camp,3.5f,180);
                if(Plan.Smithies!=null)
                    foreach(Vector3 smithy in Plan.Smithies)
                    {
                        Box("Smithy foundation",smithy+Vector3.down*0.04f,new Vector3(6.8f,0.08f,6.6f),3);
                        pavingCuts.Add(new Rect(smithy.x-3.4f,smithy.z-3.3f,6.8f,6.6f));
                        Smithy(smithy);
                    }
                if(Plan.MarketStalls!=null)
                    foreach(Vector3 stall in Plan.MarketStalls)
                    {
                        Canopy(stall);
                        // The counter faces the lane with its long side; the keeper stands behind it (stall z + 1.7).
                        var counter=PlaceAlong("Market counter",41108,stall+Vector3.forward*0.55f,3.1f,true,transform,0.9f);
                        float top=counter.GetComponent<Renderer>().bounds.max.y-transform.position.y;
                        PlaceFlat("Market bread",211,31,new Vector3(stall.x-0.6f,top,stall.z+0.55f),transform);
                        PlaceFlat("Market plate",211,40,new Vector3(stall.x+0.5f,top,stall.z+0.5f),transform);
                        PlaceFlat("Market hamper",205,44,stall+new Vector3(-1.6f,0,1.5f),transform);
                        PlaceFlat("Market water barrel",205,0,stall+new Vector3(1.45f,0,1.5f),transform);
                    }
                if(Plan.Feature!=null)BuildYardFeature(Plan.Feature);
                if (Plan.DesertPlots != null)
                    foreach (var plot in Plan.DesertPlots) BuildDesertPlot(plot);
            }
            else Furnish();
            Decorate();
            if(Plan.HasBarracks)BuildBarracks(Plan.BarracksPosition);
            if(!Plan.Town && location.Summary.LegacyLocation.HasDungeon && !daedric)BuildCellarEntrance(Plan.Buildings.Single(b=>b.Kind==38));
            BuildBallistas();
            WallGalleries();   // 1.0.5 (owner): a wider wall walk on the inner face (FortGalleries.cs), after ladders and props
            if(!Timber && !daedric){BuildLowWallStairs();OpenTowerMerlons();}   // 1.0.5 (owner): no tower merlon across a way onto a walk
            if(!Timber && !daedric){BuildSecondEntrance();BuildNightTorches();}
            Physics.SyncTransforms();BuildSpecial();CandlesOnTables();
            InnerWallLadders();   // 1.0.5 (owner): two more ladders, yard to wall walk (FortBallistas.cs)
            Physics.SyncTransforms();if(!daedric && !orcHold)KeepWindows();   // 0.9.2: after everything that may stand against a keep wall
            RemoveLaddersInStairs();   // 0.9.3
            if (!string.IsNullOrEmpty(Plan.DesertPalette)) BuildDesertDeckAccess();
            PlanLadderSnaps();   // 0.9.5
            PrepareExteriorTrapSites();
            BuildGimmicks();   // 0.16.0: secret caches, dart traps, war banners in the dungeon keeps
            BeastCageIn();   // 0.26.0: a DEE beast's courtyard cage (FortCages.cs)
            ClearStairEnds();   // 1.0.4 (owner): nothing stands at the foot or head of a stair (FortStairClear.cs); before BatchStone merges boxes
            BuildPaths();if(!Timber && Plan.Scenario!="Daedric")LastMerlonSweep();CutGalleriesAtLadders();DropFloatingTeeth();BatchStone();Physics.SyncTransforms();
            gameObject.AddComponent<FortNightLights>().Level=this;   // 1.0.5 (owner): every fort light always on
            if(Plan.Town)gameObject.AddComponent<FortNoticeBoard>().Level=this;   // 1.0.5 (owner): Notice Boards' board inside the gate
            if (Plan.Town || FortConquest.Settled(this) != null) FindKeepNobleSpot();   // 0.23.0: a held raider fort has a noble too
            Debug.Log("[Forts] Built "+Plan.Source+": "+Plan.Width+"x"+Plan.Depth+" cells; DET props="+DetProps+"; map="+location.Summary.MapPixelX+","+location.Summary.MapPixelY+"; buildMs="+watch.ElapsedMilliseconds+"; visibleRenderers="+GetComponentsInChildren<Renderer>().Count(r=>r.enabled)+"; memoryMB mono="+System.GC.GetTotalMemory(false)/1048576+" unity="+UnityEngine.Profiling.Profiler.GetTotalAllocatedMemoryLong()/1048576+" reserved="+UnityEngine.Profiling.Profiler.GetTotalReservedMemoryLong()/1048576);
        }
        public void Populate(bool nativeLoad=false)
        {
            if(Populated)return;
            var state=Host.Population(LocationId);
            // 0.21.2 fix: DFU rebuilds a restored enemy from its kind in GameObjectHelper.EnemyDict and silently leaves it without an
            // entity when the kind is missing (other mods may rebuild that table). Make sure Forts' kinds are there first, and repair
            // any enemy DFU already restored without one (a native save load), or the fort failed to build.
            FortSoldierRegistry.EnsureRegistered();
            if(!DeeBeasts)DropBeasts(state);   // 0.26.0: DEE removed since the beasts were saved: DFU could not rebuild them
            if(state.Visited && state.Enemies!=null)
                foreach(var e in GetComponentsInChildren<SerializableEnemy>(true).Concat(FortMod.Enemies<SerializableEnemy>()).Distinct())
                {
                    var body=e.GetComponent<DaggerfallEntityBehaviour>(); var de=e.GetComponent<DaggerfallEnemy>();
                    if(body==null || body.Entity!=null || de==null)continue;
                    var saved=state.Enemies.FirstOrDefault(x=>x.loadID==de.LoadID);
                    if(saved!=null)e.RestoreSaveData(saved);
                }
            if(!state.Visited)
            {
                int lord=LeaderSlot;   // 0.20.0: the fort's lord takes this inhabitant's post (LinkLeader)
                for(int i=0;i<Plan.Enemies.Length;i++)if(i!=lord)Inhabitant(i);
                foreach(var chest in Plan.Chests)Chest(chest.Position,chest.Gold);
                if(!float.IsNaN(BarricadeArcher.x))Enemy(MobileTypes.Archer,BarricadeArcher);   // 0.19.0: behind the keep barricade
                state.Visited=true;
            }
            else
            {
                var enemies=state.Enemies??new EnemyData_v1[0];var loot=state.Loot??new LootContainerData_v1[0];
                // Old streamed locations are destroyed over several frames; never adopt actors beneath an inactive parent.
                // 1.0.4: DFU's registry plus the fort's own (inactive ones too), not Resources.FindObjectsOfTypeAll (the 1.0.1 crash family).
                var known=GetComponentsInChildren<DaggerfallEnemy>(true).Concat(FortMod.Enemies<DaggerfallEnemy>()).Distinct().ToList();
                var live=new HashSet<ulong>(known.Where(e=>e!=null && e.transform.parent!=null && e.transform.parent.gameObject.activeInHierarchy).Select(e=>e.LoadID));
                foreach(var e in enemies)
                {
                    e.currentPosition=transform.TransformPoint(e.localPosition);e.worldCompensation=GameManager.Instance.StreamingWorld.WorldCompensation;
                    // Native save loading already restores these actors; only streaming re-entry needs our snapshot.
                    // 1.0.2 (owner playtest: a fort noble vanished): DFU's RestoreEnemyData parents the actor under its spawn parent, which
                    // right after fast travel is still the location left behind; it went down with that location and the next capture
                    // saved the fort empty. Restore the same way, under the fort.
                    if(!nativeLoad && !live.Contains(e.loadID))
                    {
                        var go=GameObjectHelper.InstantiatePrefab(DaggerfallUnity.Instance.Option_EnemyPrefab.gameObject,e.gameObjectName,transform,Vector3.zero);
                        go.GetComponent<DaggerfallEnemy>().LoadID=e.loadID;
                        go.GetComponent<SerializableEnemy>().RestoreSaveData(e);
                        GameManager.Instance.RaiseOnEnemySpawnEvent(go);
                    }
                }
                var ids=new HashSet<ulong>(enemies.Select(e=>e.loadID));
                foreach(var e in GetComponentsInChildren<DaggerfallEnemy>(true).Concat(FortMod.Enemies<DaggerfallEnemy>()).Distinct().ToList())
                    if(e!=null && e.transform.parent!=null && e.transform.parent.gameObject.activeInHierarchy && ids.Contains(e.LoadID))e.transform.SetParent(transform,true);
                var lootIds=new HashSet<ulong>(FortMod.Loot<DaggerfallLoot>().Select(l=>l.LoadID));
                foreach(var l in loot)
                {
                    l.currentPosition=transform.TransformPoint(l.localPosition);l.worldCompensation=GameManager.Instance.StreamingWorld.WorldCompensation;
                    if(!nativeLoad && !lootIds.Contains(l.loadID))SaveLoadManager.StateManager.RestoreLootContainerData(new[]{l});
                }
                ids=new HashSet<ulong>(loot.Select(l=>l.loadID));
                foreach(var l in FortMod.Loot<DaggerfallLoot>().ToList())if(ids.Contains(l.LoadID))l.transform.SetParent(transform,true);
            }
            Regarrison(state);   // 0.21.1: a cleared fort's new band, about 30 days on (FortLeaders.cs)
            bool karen = Plan.Special == "Karen";
            if (karen ? !state.KarenTreasuryLoot : !state.ThroneLoot)
            {
                foreach (var spot in ThroneLootSpots) ThroneLoot(spot);
                if (karen) state.KarenTreasuryLoot = true;
                else state.ThroneLoot = true;
            }
            LinkPileLoot(state);
            if (OssuaryTreasure.HasValue && !state.OssuaryLootPlaced)
            {
                Chest(OssuaryTreasure.Value, 180);
                state.OssuaryLootPlaced = true;
            }
            // 0.9.2: a bandit archer on each palisade tower (Fort Bodius), once; older saves gain them on the next visit.
            RestoreLadders(state);   // 0.9.5: snapped ladders stay broken three days
            if(!state.TowerChest && TowerChestSpot.HasValue){TowerChest();state.TowerChest=true;}   // 0.9.3: Fort Vocco
            if(!state.PalisadeArchers){foreach(var spot in PalisadeArcherSpots)Enemy(MobileTypes.Archer,spot);foreach(var spot in OrcLookoutSpots)Enemy(MobileTypes.Orc,spot);state.PalisadeArchers=true;}   // 1.0.5: an orc on an orc hold's guard tower
            LinkBallistaCrews(state);
            if (Plan.Special == "Bodius") LinkBodiusGarrison(state);
            FortConquest.Prepare(this, state);   // 0.23.0: a conquered fort's old garrison goes
            LinkSoldiers(state);LinkGuards(state);LinkBatch200(state);LinkPatrol(state);
            if (karen) FortMod.RefreshKarenCorpses();
            if (Plan.Town || FortConquest.Settled(this) != null) { LinkKeepNoble(state); LinkArchers(state); }   // 1.0.7: archers on the walls and keep roof
            LinkPrisoners(state);
            RefreshWatergate();
            // 0.19.0 features' actors (FortExtras.cs, FortKennels.cs, FortWarlord.cs): placed once, re-linked on later visits.
            if(Graveyard!=null && !float.IsNaN(GhostSpot.x) && state.Ghost==0)
            {
                var ghost=GameObjectHelper.CreateEnemy(name+" graveyard ghost",MobileTypes.Ghost,GhostSpot+Vector3.up*1.2f,parent:transform);
                ghost.GetComponent<DaggerfallEnemy>().LoadID=state.Ghost=DaggerfallUnity.NextUID;
            }
            LinkCaptive(state);LinkFish(state);LinkHounds(state);LinkWarlord(state);LinkLeader(state);
            LinkCages(state);   // 0.26.0 (FortCages.cs)
            Restock(state);   // 1.0.9 (FortLeaders.cs)
            Populated=true;Physics.SyncTransforms();
            Debug.Log("[Forts] Populated "+name+": "+GetComponentsInChildren<SerializableEnemy>(true).Length+" actors ("+(state.Enemies==null?0:state.Enemies.Length)+" saved, native load "+nativeLoad+")");
            PlaceMazeChest();
        }
        void Enemy(MobileTypes type,Vector3 local)
        {
            var go=GameObjectHelper.CreateEnemy(name+" inhabitant",type,local+Vector3.up,parent:transform);
            go.GetComponent<DaggerfallEnemy>().LoadID=DaggerfallUnity.NextUID;
            if (IsConjurerKeep)
                go.GetComponent<DaggerfallEntityBehaviour>().Entity.Team = MobileTeams.Daedra;
        }
        void Chest(Vector3 local,int gold)
        {
            var loot=GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure,InventoryContainerImages.Chest,transform.TransformPoint(local),transform,205,21,DaggerfallUnity.NextUID);
            loot.WorldContext=WorldContext.Exterior;loot.customDrop=true;
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(gold));
        }
        // Daggerfall's own one-shot clips at a mechanism, with the game's volume and 3D falloff.
        static DaggerfallAudioSource AudioAt(Component at)
        {
            var source=at.GetComponent<DaggerfallAudioSource>();
            return source!=null ? source : at.gameObject.AddComponent<DaggerfallAudioSource>();
        }
        static void MotionSound(Component at, DungeonMover mover, float end, SoundClips opening, SoundClips closing)
        {
            var source=AudioAt(at);
            mover.Started+=()=>source.PlayOneShot(Mathf.Abs(mover.Motion.State.Target-end)<0.001f ? opening : closing);
        }
        static void Click(Component lever) { AudioAt(lever).PlayOneShot(SoundClips.ActivateLockUnlock); }
        void OnDisable() { FortCrashTrail.Fort(name,"teardown: capture begins"); if(Host!=null)Host.Capture(this); FortCrashTrail.Fort(name,"teardown: captured"); }
        void OnDestroy() { FortCrashTrail.Fort(name,"destroy begins ("+owned.Count+" owned assets)"); DungeonArt.Changed-=RefreshArt; foreach(var item in owned)if(item!=null)Destroy(item); FortCrashTrail.Fort(name,"destroyed"); }
        // Banner art by occupant (owner art, 0.9.0): Mageshold flies the Mages Guild banner, Fort Vocco its own; dungeon keeps fly their
        // occupants' colours (orcs, brigands), undead keeps hang corpses instead, one of three at random per banner.
        public string BannerArt(int index)
        {
            var held = FortConquest.Settled(this);   // 0.23.0: a conquered fort flies its region's banner
            if (held != null) return FortConquest.Banner(held.Region);
            if(Plan.Special=="MagesRetreat")return "mages_banner";
            if(Plan.Special=="FightersRetreat")return "fighters_guild_banner";
            if(Plan.Special=="Civita")return "vocco_banner";   // Fort Vocco's own colours (owner art)
            if(CityFort)return CityBanner(RegionName);   // 0.25.0 (owner): a city fort flies its region's banner
            if(Plan.Town)return null;
            switch(dungeonType)
            {
                case DFRegion.DungeonTypes.Crypt: case DFRegion.DungeonTypes.VampireHaunt:
                    return "undead_banner_"+(1+(int)((uint)(LocationId*7919+index*104729)%3));
                case DFRegion.DungeonTypes.OrcStronghold: return "orc_banner";
                case DFRegion.DungeonTypes.HumanStronghold: return "bandit_banner";
                default: return null;
            }
        }
        // Hung Dungeon Systems pictures, re-textured when its Vanilla/HD setting changes.
        public readonly List<KeyValuePair<Renderer,string>> ArtHangings=new List<KeyValuePair<Renderer,string>>();
        GameObject Hang(string art,Texture2D picture,Vector3 top,Vector3 facing,float width)
        {
            if(ArtHangings.Count==0)DungeonArt.Changed+=RefreshArt;
            var go=DungeonArt.Hanging(art,transform,picture,top,facing,width);owned.Add(go.GetComponent<MeshFilter>().sharedMesh);
            owned.Add(go.GetComponent<Renderer>().sharedMaterial);ArtHangings.Add(new KeyValuePair<Renderer,string>(go.GetComponent<Renderer>(),art));
            return go;
        }
        // Hanging corpses (owner): always pinned flat against a wall. Looks both ways across the hanging, at its middle
        // near its top and near its feet, for the nearest upright face that covers it; moves it 4 cm out from that face, facing away.
        // Without one it hangs on a rope instead (HangOnRope).
        bool PinToWall(GameObject go)
        {
            Physics.SyncTransforms();
            var t=go.transform;float height=go.GetComponent<MeshFilter>().sharedMesh.bounds.size.y;
            Vector3 mid=t.position+Vector3.down*height/2,feet=t.position+Vector3.down*(height-0.15f);
            RaycastHit best=new RaycastHit();bool found=false;
            foreach(var dir in new[]{t.forward,-t.forward})
            {
                RaycastHit hit,low;
                if(!Physics.Raycast(mid,dir,out hit,2.5f,~0,QueryTriggerInteraction.Ignore) || Mathf.Abs(hit.normal.y)>0.3f)continue;
                if(!Physics.Raycast(feet,dir,out low,hit.distance+0.4f,~0,QueryTriggerInteraction.Ignore) ||
                    !Physics.Raycast(t.position+Vector3.down*0.15f,dir,out low,hit.distance+0.4f,~0,QueryTriggerInteraction.Ignore))continue;   // the face covers it head to feet
                if(!found || hit.distance<best.distance){best=hit;found=true;}
            }
            if(!found){HangOnRope(go,height);return true;}
            Vector3 normal=new Vector3(best.normal.x,0,best.normal.z).normalized;
            t.position=new Vector3(best.point.x,t.position.y,best.point.z)+normal*0.04f;
            t.rotation=Quaternion.LookRotation(-normal,Vector3.up);   // Hanging faces -forward: its picture looks out from the wall
            return true;
        }
        // A corpse no wall covers (owner): hung on a rope from whatever is just above it, else from a small timber gibbet
        // (post from the ground, arm over the corpse) standing beside it.
        public readonly List<Transform> CorpseRopes=new List<Transform>();
        internal void HangOnRope(GameObject go,float height)
        {
            var t=go.transform;Vector3 top=t.position;RaycastHit hit;
            var rope=new GameObject("Corpse rope").transform;rope.SetParent(transform,false);CorpseRopes.Add(rope);
            float tie;
            if(Physics.Raycast(top+Vector3.up*0.05f,Vector3.up,out hit,1.5f,~0,QueryTriggerInteraction.Ignore))tie=hit.point.y;
            else
            {
                tie=top.y+0.6f;Vector3 side=t.right*0.75f,post=top+side;
                float ground=Physics.Raycast(post+Vector3.down*0.1f,Vector3.down,out hit,30,~0,QueryTriggerInteraction.Ignore) ? hit.point.y : top.y-height-1;
                Vector3 lp=transform.InverseTransformPoint(post);float lg=transform.InverseTransformPoint(new Vector3(0,ground,0)).y,lt=transform.InverseTransformPoint(new Vector3(0,tie,0)).y;
                Box("Gibbet post",new Vector3(lp.x,(lg+lt+0.12f)/2,lp.z),new Vector3(0.16f,lt+0.12f-lg,0.16f),2,rope);
                Vector3 lm=transform.InverseTransformPoint(top+side/2);
                Box("Gibbet arm",new Vector3(lm.x,lt+0.04f,lm.z),new Vector3(0.95f,0.12f,0.12f),2,rope,Quaternion.LookRotation(t.forward));
            }
            Vector3 lr=transform.InverseTransformPoint(top);float lrt=transform.InverseTransformPoint(new Vector3(0,tie,0)).y;
            var cord=Box("Corpse rope",new Vector3(lr.x,(lr.y-0.12f+lrt)/2,lr.z),new Vector3(0.035f,lrt-lr.y+0.12f,0.035f),2,rope);
            var hemp=new Material(Shader.Find("Daggerfall/Default"));hemp.color=new Color(0.45f,0.34f,0.2f);owned.Add(hemp);
            cord.GetComponent<Renderer>().sharedMaterial=hemp;cord.GetComponent<Collider>().enabled=false;
            t.position+=Vector3.down*0.08f;   // the noose takes up a little of the rope
        }
        void RefreshArt()
        {
            foreach(var pair in ArtHangings){var t=DungeonArt.Texture(pair.Value);if(pair.Key!=null && t!=null)pair.Key.sharedMaterial.mainTexture=t;}
            Material plaster;
            if (surfaces.TryGetValue(KarenHarling, out plaster))
                plaster.mainTexture = DungeonArt.Texture("karen_harling");
            Material gold;
            if (surfaces.TryGetValue(KarenGold, out gold))
                gold.mainTexture = DungeonArt.Gold();
        }
    }

    // Town gates follow the day (0.9.0): open at dawn, closed at dusk (DFU's DawnHour/DuskHour, as its night lighting).
    // The roof winch still works at any hour; the clock only acts when day turns to night or back.
    public class FortGateClock : MonoBehaviour
    {
        public FortLevel Level;
        public DungeonMover Mover;   // 0.9.1: a side town gate; null = the main gate
        bool? wasNight;
        void Update()
        {
            var mover=Mover!=null ? Mover : Level!=null ? Level.Gate : null;
            if(mover==null || GameManager.IsGamePaused || !GameManager.HasInstance)return;
            bool night=DaggerfallUnity.Instance.WorldTime.Now.IsNight;
            if(wasNight==night)return;
            bool first=wasNight==null;wasNight=night;
            float want=night ? 0 : 4.2f;
            if(Mathf.Abs(mover.Motion.State.Target-want)<0.001f)return;
            // On arrival the gate is simply in its proper state; at dawn and dusk it winds up or down with its sounds.
            if(first)mover.MoveTo(want,100);else mover.Toggle();
        }
    }
}
