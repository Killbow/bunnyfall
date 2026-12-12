using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Formulas;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        void BuildYardFeature(FortYardFeature feature)
        {
            Vector3 p=feature.Position;
            switch(feature.Style)
            {
                case "Ossuary":
                    BuildOssuary(p);
                    break;
                case "Well":
                    Box("Well footing",p+Vector3.up*.08f,new Vector3(2.6f,.18f,2.6f),1);
                    foreach(float side in new[]{-1f,1f})
                    {
                        Box("Well rim",p+new Vector3(0,.48f,.92f*side),new Vector3(2.2f,.68f,.36f),0);
                        Box("Well side",p+new Vector3(.92f*side,.48f,0),new Vector3(.36f,.68f,1.48f),0);
                        Box("Well post",p+new Vector3(1.23f*side,1.2f,0),new Vector3(.18f,2.4f,.18f),2);
                    }
                    Box("Well covered shaft",p+Vector3.up*.61f,new Vector3(1.48f,.15f,1.48f),2);
                    Box("Well crossbeam",p+Vector3.up*2.43f,new Vector3(2.75f,.18f,.2f),2);
                    break;
                case "Memorial":
                    Box("Memorial step",p+Vector3.up*.11f,new Vector3(2.8f,.22f,2.4f),1);
                    Box("Memorial plinth",p+Vector3.up*.36f,new Vector3(1.9f,.34f,1.5f),1);
                    Box("Standing memorial",p+Vector3.up*1.34f,new Vector3(.89f,1.65f,.53f),6);
                    Box("Memorial cap",p+Vector3.up*2.16f,new Vector3(1.07f,.22f,.64f),1);
                    break;
                case "SupplyRack":
                    foreach(float x in new[]{-1.54f,1.54f})
                        foreach(float z in new[]{-.64f,.64f})
                            Box("Supply rack upright",p+new Vector3(x,1.1f,z),new Vector3(.18f,2.2f,.18f),2);
                    foreach(float y in new[]{.18f,.86f,1.56f})
                        Box("Supply rack shelf",p+Vector3.up*y,new Vector3(3.3f,.14f,1.47f),2);
                    Box("Rack provisions crate",p+new Vector3(.57f,1.12f,0),new Vector3(.68f,.38f,.56f),2);
                    Box("Rack iron-bound box",p+new Vector3(-.72f,1.78f,0),new Vector3(.81f,.29f,.5f),4);
                    break;
                case "Training":
                    foreach(float x in new[]{-1.68f,0,1.68f})
                        Box("Practice fence post",p+new Vector3(x,.78f,0),new Vector3(.23f,1.56f,.23f),2);
                    foreach(float y in new[]{.42f,1.08f})
                        Box("Practice fence rail",p+Vector3.up*y,new Vector3(3.34f,.14f,.14f),2);
                    PlaceFlat("Fence practice target",211,20,p+new Vector3(.8f,0,-.85f),transform);
                    break;
                case "Ruin":
                    Box("Fallen wall remnant",p+new Vector3(-.55f,.48f,.8f),new Vector3(3.5f,.96f,.77f));
                    Box("Ruined return",p+new Vector3(-1.9f,.36f,-.19f),new Vector3(.74f,.72f,1.21f));
                    Box("Fallen stone",p+new Vector3(.92f,.17f,-.32f),new Vector3(.88f,.37f,.57f),1,null,Quaternion.Euler(0,23,0));
                    Box("Broken coping",p+new Vector3(-.32f,.14f,-1.0f),new Vector3(.65f,.31f,.45f),1,null,Quaternion.Euler(0,48,0));
                    break;
                case "Cistern": case "Oasis": case "Signal": case "Observatory":
                case "Seal": case "PressureSeal": case "Barricade": case "Hoist":
                    BuildDesertYard(feature.Style, p);
                    break;
                default: throw new ArgumentException("Unknown fort courtyard feature: "+feature.Style);
            }
        }

        void Deck(string name, float left, float right, float south, float north, float top, int surface)
        {
            if (DeckAroundHole(name, left, right, south, north, top, surface)) return;   // 0.19.0 rotten floorboards (FortAmbush.cs)
            Box(name, new Vector3((left+right)/2,top-0.2f,(south+north)/2),
                new Vector3(right-left,0.4f,north-south),surface);
        }

        void BuildKeepRooms(Vector3 p, float width, float depth, Vector3 landing, Vector3 upperStart)
        {
            float west=p.x-width/2+0.7f, east=p.x+width/2-0.7f;
            float south=p.z-depth/2+0.7f, north=p.z+depth/2-0.7f;
            float openingLeft=upperStart.x-0.9f, openingRight=upperStart.x+0.9f;
            float openingSouth=p.z-depth/2+2, openingNorth=upperStart.z-3.1f;   // where the second flight lands (KeepTop moves up with taller keeps)
            if (Plan.Town)
                openingNorth = Mathf.Lerp(openingSouth, upperStart.z, 2.8f / (KeepLevel(2) - KeepLevel(1))) + 0.55f;
            PlanRottenFloor(east, south, north, openingLeft);

            // Odd levels open over the west lane (the flight arriving at its north landing); even levels open over the
            // east lane. The top level is the stone roof. Two storeys give exactly the pre-0.8.0 keep.
            int floors=KeepFloorCount;
            for(int k=1;k<=floors;k++)
            {
                float y=KeepLevel(k);bool top=k==floors;int deck=top ? 1 : 2;
                string name=top && k>1 ? "Keep roof" : "Keep storey "+k;
                if(k%2==1)
                {
                    Deck(k==1 ? "Keep second floor" : name,openingLeft,east,south,north,y,deck);
                    Deck(k==1 ? "Keep stair landing" : name+" landing",west,openingLeft,landing.z,north,y,deck);
                    float guardEnd=landing.z-0.5f;
                    Box(k==1 ? "Keep landing guard" : name+" guard",new Vector3(openingLeft-0.06f,y+0.46f,(south+guardEnd)/2),
                        new Vector3(0.12f,0.92f,guardEnd-south),2);
                    continue;
                }
                // The north cover ends where the rising stair still has over two metres of headroom.
                Deck(name+" west",west,openingLeft,south,north,y,deck);
                bool openGable = top && Plan.Special == "Karen";
                float deckEast = openGable ? KarenRoofWest(p, width) : east;
                Deck(name+" east",openingRight,deckEast,south,north,y,deck);
                Deck(name+" landing",openingLeft,openingRight,south,openingSouth,y,deck);
                Deck(name+" north cover",openingLeft,openingRight,openingNorth,north,y,deck);
                foreach(float x in new[]{openingLeft-0.07f,openingRight+0.07f})
                    Box(top ? "Roof stair cheek" : name+" stair cheek",new Vector3(x,y+0.48f,(openingSouth+openingNorth)/2),
                        new Vector3(0.14f,0.96f,openingNorth-openingSouth),top ? 0 : 2);
                Box(top ? "Roof stair end guard" : name+" stair end guard",new Vector3((openingLeft+openingRight)/2,y+0.48f,openingNorth+0.07f),
                    new Vector3(openingRight-openingLeft+0.28f,0.96f,0.14f),top ? 0 : 2);
            }

            if (IsConjurerKeep)
            {
                FurnishConjurerKeep(p, east, north, floors);
                return;
            }
            // Each keep is furnished for what lives in it: garrison mess, orc trophy hall, vampire hall or crypt ossuary.
            bool orc=dungeonType==DFRegion.DungeonTypes.OrcStronghold, crypt=dungeonType==DFRegion.DungeonTypes.Crypt;
            bool vampire=dungeonType==DFRegion.DungeonTypes.VampireHaunt;
            Vector3 ground=p+Vector3.up*0.06f, upper=new Vector3(p.x,landing.y,p.z);
            if(Plan.Special=="Bodius"){BodiusKeep(p,east,south,north);return;}
            if(Plan.Special=="Civita"){CivitaPalace(p,east,south,north);return;}
            if(Plan.Special=="Karen"){KarenRooms(p,east,south,north,landing);return;}
            if(crypt)
                Flats(ground,"Keep ossuary",new[]{
                    new Vector4(211,26,1.0f,4.9f),new Vector4(211,27,2.4f,4.9f),new Vector4(206,29,1.2f,2.0f),new Vector4(206,31,3.0f,2.6f),
                    new Vector4(206,24,4.5f,-3.4f),new Vector4(206,25,4.5f,-0.8f),new Vector4(206,10,4.9f,4.9f),new Vector4(206,8,0.2f,3.2f),
                    new Vector4(210,5,2.0f,2.3f),new Vector4(210,5,4.6f,-2.1f)});
            else
            {
                // 0.20.0 (owner): an orc keep's hall ends in the warchief's throne, so its mess table stands further forward.
                var table=Dining("Keep mess",ground+(orc ? new Vector3(1.5f,0,-2.0f) : new Vector3(1.9f,0,2.1f)),2.7f,true,2);
                var bounds=table.GetComponent<Renderer>().bounds;
                Vector3 tableTop=transform.InverseTransformPoint(new Vector3(bounds.center.x,bounds.max.y,bounds.center.z));
                if(!vampire)
                {
                    PlaceFlat("Bread on the mess table",211,31,tableTop+Vector3.left*0.85f,transform);
                    PlaceFlat("Supper on the mess table",211,40,tableTop+Vector3.right*0.85f,transform);
                }
                var candle=PlaceFlat("Keep mess candle",210,5,tableTop,transform);
                Settle(candle,tableTop);
                PlaceFlat("Keep water barrel",205,0,p+new Vector3(4.45f,0.06f,-3.4f),transform);
                PlaceFlat("Keep spear rack",211,14,p+new Vector3(4.55f,0.06f,-0.75f),transform);
                if(orc){Flats(ground,"Keep trophy",new[]{
                    new Vector4(206,7,2.6f,-4.9f),new Vector4(206,8,4.6f,-1.9f),
                    new Vector4(205,25,4.6f,4.6f),new Vector4(205,24,3.2f,4.9f)});
                    OrcThrone(p,north);}
                else if(vampire)Flats(ground,"Keep blood hall",new[]{
                    new Vector4(211,26,4.9f,4.9f),new Vector4(211,27,3.6f,4.9f),new Vector4(206,14,4.1f,-1.8f),
                    new Vector4(206,33,4.1f,-2.4f),new Vector4(210,5,0.6f,4.6f)});
                else PlaceModel("Keep food cupboard",41003,new Vector3(east-0.85f,0.06f,north-0.95f),1.55f,180,transform);
            }
            PlaceFlat("Keep landing candle",210,21,new Vector3(p.x+0.4f,landing.y,north-1.1f),transform);
            for(int k=2;k<floors;k++)FurnishKeepStorey(k,p,east,north,openingRight);
            if(orc)KeepOrcWoman(p,west,east,south,north);

            if(!Plan.AuthoredYard || orc)
            {
                Cage(1,new Vector3(east-1.6f,landing.y,p.z-3.35f));
                Cage(2,new Vector3(east-1.6f,landing.y,p.z+0.45f));
                if(orc)
                {
                    Flats(upper,"Keep prison",new[]{new Vector4(211,18,-0.6f,3.8f),new Vector4(206,8,0.2f,-4.9f),new Vector4(210,20,0.9f,4.9f)});
                }
            }
            else
            {
                if(crypt)Flats(upper,"Keep upper crypt",new[]{
                    new Vector4(211,26,5.0f,3.4f),new Vector4(211,27,5.0f,1.8f),new Vector4(206,8,2.4f,0.8f),new Vector4(206,29,3.6f,-1.6f),
                    new Vector4(206,24,4.6f,-4.4f),new Vector4(210,5,3.0f,2.1f)});
                else
                {
                    Dining("Keep upper",upper+new Vector3(3.1f,0,0.6f),2.7f,false,1);
                    PlaceFlat("Keep upper supplies",205,44,new Vector3(east-0.8f,landing.y,south+1.1f),transform);
                }
                if(vampire)Flats(upper,"Keep upper coffin",new[]{new Vector4(211,26,5.0f,-2.6f),new Vector4(211,27,5.0f,3.9f),new Vector4(210,5,4.9f,0.6f)});
                else if(!crypt)
                {
                    foreach(float z in new[]{-2.6f,3.9f})PlaceAlong("Keep upper bunk",41000,upper+new Vector3(4.9f,0,z),2.2f,false,transform);
                    PlaceFlat("Keep upper weapon rack",211,14,upper+new Vector3(1.2f,0,4.9f),transform);
                }
                if(crypt || vampire)Hang("Keep upper hanging cage",206,26,new Vector3(p.x+0.8f,0,p.z+4.2f),KeepCeiling);
                Gibbet(1,upper+new Vector3(-0.6f,0,-3.5f),KeepCeiling,new Vector3(p.x+1.0f,landing.y+1.15f,south+0.06f),0);
            }
        }

        void FurnishConjurerKeep(Vector3 centre, float east, float north, int floors)
        {
            for (int storey = 0; storey < floors - 1; storey++)
            {
                float y = KeepLevel(storey);
                var table = Dining("Conjurer worktable", new Vector3(east - 1.5f, y, north - 2.0f), 2.4f, false, 0);
                var bounds = table.GetComponent<Renderer>().bounds;
                var top = transform.InverseTransformPoint(new Vector3(bounds.center.x, bounds.max.y, bounds.center.z));
                PlaceFlat("Conjurer's candle", 210, 21, top, transform);
                PlaceModel("Conjurer's cabinet", 41003, new Vector3(east - 0.8f, y, centre.z - 3.8f), 1.45f, 270, transform);
            }

            float level = KeepLevel(floors - 1);
            Vector3 focus = centre + new Vector3(2.8f, level, 0.15f);
            var outer = Annulus("Summoning circle", focus, 1.82f, 2.05f, 16, 0, level + 0.017f, 4, true);
            var inner = Annulus("Summoning circle inlay", focus, 1.18f, 1.27f, 8, 22.5f, level + 0.017f, 4, true);
            var tint = Plan.DesertPalette == "Sandstone" ? new Color(1f, 0.37f, 0.12f)
                : Plan.DesertPalette == "Limestone" ? new Color(0.32f, 0.68f, 1f) : new Color(0.73f, 0.44f, 1f);
            var material = new Material(Surface(4)) { color = tint };
            owned.Add(material);
            outer.GetComponent<Renderer>().sharedMaterial = material;
            inner.GetComponent<Renderer>().sharedMaterial = material;
            foreach (float side in new[] { -1f, 1f })
                PlaceFlat("Summoning candle", 210, 5, focus + Vector3.forward * side * 2.12f, transform);
            var lightObject = new GameObject("Summoning light");
            lightObject.transform.SetParent(transform, false);
            lightObject.transform.localPosition = focus + Vector3.up * 1.45f;
            var light = lightObject.AddComponent<Light>();
            light.type = LightType.Point;
            light.color = tint;
            light.range = 6f;
            light.intensity = 0.9f;
        }

        public const int OrcWomanArchive=10018, OrcWomanRecord=1;
        public GameObject OrcWoman { get; private set; }
        // Orc keeps: the DET orc woman sits on the keep's ground floor at the open spot farthest from its furniture, stairs and
        // walls (at least 1.2 m clear), never in the entry passage. Replaces the yard "orc bather" of the older plans.
        void KeepOrcWoman(Vector3 p,float west,float east,float south,float north)
        {
            var near=GetComponentsInChildren<Renderer>().Where(r=>r.enabled && r.bounds.size.y>0.25f).Select(r=>r.bounds)
                .Where(b=>{var lo=transform.InverseTransformPoint(b.min);var hi=transform.InverseTransformPoint(b.max);
                    return lo.y<2.5f && hi.y>0.1f && hi.x>west-1 && lo.x<east+1 && hi.z>south-1 && lo.z<north+1;}).ToList();
            // The cellar hatch (FortFeatures.BuildCellarEntrance, built later) is flat but needs room to open and climb down.
            near.Add(new Bounds(transform.TransformPoint(new Vector3(west+3.8f,0.5f,south+4.4f)),new Vector3(2.7f,1,2.7f)));
            Vector3 best=Vector3.zero;float clearance=0;
            for(float x=west+0.6f;x<=east-0.6f;x+=0.3f)
                for(float z=south+0.6f;z<=north-0.6f;z+=0.3f)
                {
                    if(Mathf.Abs(x-p.x)<2.2f && z<south+3)continue;   // the entry passage
                    Vector3 at=transform.TransformPoint(new Vector3(x,0.9f,z));
                    float d=near.Count==0 ? 99 : Mathf.Sqrt(near.Min(b=>b.SqrDistance(at)));
                    if(d>clearance){clearance=d;best=new Vector3(x,0.06f,z);}
                }
            if(clearance<1.2f)return;
            OrcWoman=PlaceFlat("Keep orc woman",OrcWomanArchive,OrcWomanRecord,best,transform);
        }
        // Storeys above the first (taller keeps, 0.8.0), on the east side clear of both stair lanes: a dormitory, then an
        // armoury; crypt keeps hold coffins and bones instead.
        void FurnishKeepStorey(int k,Vector3 p,float east,float north,float openingRight)
        {
            float y=KeepLevel(k);Vector3 floor=new Vector3(p.x,y,p.z);
            if(dungeonType==DFRegion.DungeonTypes.Crypt)
                Flats(floor,"Keep storey "+k+" ossuary",new[]{new Vector4(211,26,4.9f,3.4f),new Vector4(211,27,4.9f,-2.0f),new Vector4(206,8,3.2f,0.6f),new Vector4(206,29,3.6f,-3.8f)});
            else if(k%2==0)
            {
                foreach(float z in new[]{-2.6f,3.9f})PlaceAlong("Keep storey "+k+" bunk",41000,floor+new Vector3(4.9f,0,z),2.2f,false,transform);
                PlaceFlat("Keep storey "+k+" chest",205,44,new Vector3(east-0.8f,y,p.z+0.7f),transform);
            }
            else Flats(floor,"Keep storey "+k+" armoury",new[]{new Vector4(211,14,5.0f,3.6f),new Vector4(211,14,5.0f,1.8f),new Vector4(205,42,5.0f,0.2f),
                new Vector4(205,25,4.6f,-3.4f),new Vector4(205,24,3.2f,-4.4f)});
            PlaceFlat("Keep storey "+k+" candle",210,5,new Vector3(Mathf.Min(openingRight+1.2f,east-1),y,north-1.0f),transform);
        }
        const float KeepCeiling=8.6f, TableHeight=0.82f;
        const int CageLock=8;
        DFRegion.DungeonTypes dungeonType;
        // Daggerfall furniture models differ in which axis is long, so turn each piece until its long side runs as asked.
        GameObject PlaceAlong(string name, uint model, Vector3 floor, float length, bool alongX, Transform parent, float height=0)
        {
            var prop=PlaceModel(name,model,floor,length,0,parent);
            var renderer=prop.GetComponent<Renderer>();
            if((renderer.bounds.size.x>=renderer.bounds.size.z)!=alongX)prop.transform.localRotation=Quaternion.Euler(0,90,0);
            if(height>0)prop.transform.localScale=Vector3.Scale(prop.transform.localScale,new Vector3(1,height/renderer.bounds.size.y,1));
            Settle(prop,floor);
            return prop;
        }
        // Tables stand at counter height for the people flats (about half their height); benches run beside the long side.
        GameObject Dining(string label, Vector3 floor, float length, bool alongX, int benches)
        {
            var table=PlaceAlong(label+" table",41108,floor,length,alongX,transform,TableHeight);
            var size=table.GetComponent<Renderer>().bounds.size;
            Vector3 side=alongX ? Vector3.forward : Vector3.right;
            Vector3 across=side*((alongX ? size.z : size.x)/2+0.42f);
            for(int i=0;i<benches;i++)PlaceAlong(label+" bench",41105,floor+(i==0 ? -across : across),length*0.85f,alongX,transform,0.46f);
            return table;
        }
        void Flats(Vector3 origin, string label, Vector4[] items)
        {
            foreach(var item in items)PlaceFlat(label+" "+item.x+"-"+item.y,(int)item.x,(int)item.y,origin+new Vector3(item.z,0,item.w),transform);
        }
        void Hang(string name, int archive, int record, Vector3 at, float ceiling)
        {
            var prop=PlaceFlat(name,archive,record,new Vector3(at.x,0,at.z),transform);
            prop.transform.position+=Vector3.up*(transform.TransformPoint(Vector3.up*ceiling).y-prop.GetComponent<Renderer>().bounds.max.y);
        }
        void Settle(GameObject prop, Vector3 floor)
        {
            var bounds=prop.GetComponent<Renderer>().bounds;
            prop.transform.position+=transform.TransformPoint(floor)-new Vector3(bounds.center.x,bounds.min.y,bounds.center.z);
        }

        // Hanging gibbet: a round iron cage on a chain. A wall lever swings its door open, or the player picks its lock in Steal mode.
        void Gibbet(int number, Vector3 floor, float ceiling, Vector3 leverAt, float doorYaw)
        {
            string label="Gibbet cage "+number, id="gibbet-cage-"+number;
            const float radius=0.7f, lift=0.3f, height=2.05f; const int count=16;
            var root=new GameObject(label).transform;
            root.SetParent(transform,false);root.localPosition=floor;root.localRotation=Quaternion.Euler(0,doorYaw,0);
            Func<float,float,Vector3> at=(angle,y)=>Quaternion.Euler(0,angle,0)*Vector3.forward*radius+Vector3.up*y;
            // The door is the quarter facing local +z, from the latch upright at -45 degrees to the fixed hinge upright at +45.
            Func<float,bool> door=angle=>angle>-50 && angle<40;
            var hinge=new GameObject(label+" door hinge").transform;
            hinge.SetParent(root,false);hinge.localPosition=at(45,0);movingGeometry.Add(hinge);
            Vector3 toHinge=-at(45,0);
            for(int i=0;i<count;i++)
            {
                float angle=Mathf.DeltaAngle(0,i*360f/count), next=angle+360f/count;
                bool leaf=door(angle);
                var upright=Box(label+" upright",at(angle,lift+height/2)+(leaf ? toHinge : Vector3.zero),new Vector3(0.05f,height,0.05f),4,leaf ? hinge : root);
                upright.GetComponent<Collider>().enabled=!leaf;
                if(!leaf && door(Mathf.DeltaAngle(0,next)))continue; // the open latch side of the doorway
                foreach(float y in new[]{lift,lift+height})
                {
                    Vector3 a=at(angle,y),b=at(next,y);
                    Box(label+" ring",(a+b)/2+(leaf ? toHinge : Vector3.zero),new Vector3(0.05f,0.06f,(b-a).magnitude+0.04f),4,leaf ? hinge : root,Quaternion.LookRotation(b-a))
                        .GetComponent<Collider>().enabled=false;
                }
            }
            foreach(float angle in new[]{45f,135f})
                Box(label+" floor slat",Vector3.up*lift,new Vector3(0.08f,0.05f,radius*2),4,root,Quaternion.Euler(0,angle,0));
            Vector3 apex=Vector3.up*(lift+height+0.38f);
            foreach(float angle in new[]{45f,135f,225f,-90f})
            {
                Vector3 a=at(angle,lift+height);
                Box(label+" dome bar",(a+apex)/2,new Vector3(0.05f,0.05f,(apex-a).magnitude),4,root,Quaternion.LookRotation(apex-a)).GetComponent<Collider>().enabled=false;
            }
            float top=ceiling-floor.y;
            for(int link=0;apex.y+link*0.13f<top-0.08f;link++)
                Box(label+" chain link",apex+Vector3.up*(link*0.13f+0.065f),new Vector3(0.07f,0.14f,0.025f),4,root,Quaternion.Euler(0,link%2*90,0))
                    .GetComponent<Collider>().enabled=false;
            Box(label+" ceiling ring",Vector3.up*(top-0.04f),new Vector3(0.3f,0.08f,0.3f),4,root);

            // The leaf collider blocks the doorway, takes activation and lets the mover stop short of the player.
            var leafObject=new GameObject(label+" door");
            leafObject.transform.SetParent(hinge,false);
            Vector3 chord=at(-45,0)-at(45,0);
            leafObject.transform.localRotation=Quaternion.LookRotation(chord);
            var leafCollider=leafObject.AddComponent<BoxCollider>();
            leafCollider.center=new Vector3(0,lift+height/2,chord.magnitude/2);leafCollider.size=new Vector3(0.14f,height,chord.magnitude);
            Vector3 middle=at(0,0)-at(45,0);
            float swing=(Quaternion.Euler(0,100,0)*middle+at(45,0)).magnitude>(Quaternion.Euler(0,-100,0)*middle+at(45,0)).magnitude ? 100 : -100;

            // Wall lever facing +z into the room.
            Box(label+" lever plate",leverAt,new Vector3(0.34f,0.5f,0.08f),2);
            Transform lever=MovingPart(label+" lever pivot",leverAt+Vector3.forward*0.09f);
            var handle=Box(label+" lever",Vector3.up*0.17f,new Vector3(0.09f,0.38f,0.09f),4,lever);
            var mover=Session.AddMover(id,0,1,0.9f,0,false,value=>
            {
                hinge.localRotation=Quaternion.Euler(0,swing*value,0);
                lever.localRotation=Quaternion.AngleAxis(Mathf.Lerp(35,-35,value),Vector3.right);
            },()=>PlayerObstructs(leafCollider));
            MotionSound(hinge,mover,1,SoundClips.DungeonDoorOpen,SoundClips.DungeonDoorClose);AudioAt(handle.transform);
            // 0.26.0: the way out, through the door (local +z) and a pace clear of it.
            Vector3 outward=Quaternion.Euler(0,doorYaw,0)*Vector3.forward;
            CageSpots.Add(new CageSpot{Id=id,Floor=floor+Vector3.up*(lift+0.05f),Places=new[]{floor+Vector3.up*(lift+0.05f)},Mover=mover,OpenAt=0.6f,
                Exit=new[]{floor+outward*(radius+0.5f),floor+outward*(radius+1.5f)}});
            Session.AddTrigger(handle,id+"-lever",false,()=>{ Click(handle.transform);mover.Toggle(); });
            var flag=new GameObject(label+" lock state");flag.transform.SetParent(root,false);
            var unlocked=Session.AddTrigger(flag,id+"-unlocked",true,()=>{});
            int failedSkill=-1;
            Session.AddTrigger(leafObject,id+"-door",false,()=>
            {
                if(unlocked.Used || mover.Motion.State.Value>0.001f || mover.Motion.State.Moving) { mover.Toggle(); return; }
                var gm=GameManager.Instance;
                if(gm.PlayerActivate.CurrentMode!=PlayerActivateModes.Steal) { DaggerfallUI.SetMidScreenText("The cage door is locked."); return; }
                // Native locked-door rules: one attempt per lockpicking skill level and a skill tally on every attempt.
                var player=gm.PlayerEntity;int skill=player.Skills.GetLiveSkillValue(DFCareer.Skills.Lockpicking);
                if(skill==failedSkill)return;
                player.TallySkill(DFCareer.Skills.Lockpicking,1);
                if(Dice100.FailedRoll(FormulaHelper.CalculateInteriorLockpickingChance(player.Level,CageLock,skill)))
                {
                    DaggerfallUI.Instance.PopupMessage(TextManager.Instance.GetLocalizedText("lockpickingFailure"));failedSkill=skill;return;
                }
                DaggerfallUI.Instance.PopupMessage(TextManager.Instance.GetLocalizedText("lockpickingSuccess"));
                Click(leafObject.transform);unlocked.TryActivate();mover.Toggle();
            });
        }

        // An AIV enclosure rebuilt as an enterable hall: open archway on the south face, walkable flat roof, furnished by use.
        void Hall(FortBuilding b)
        {
            float w=b.Width*S,d=b.Depth*S;
            Vector3 p=Cell(b.X+b.Width/2f,0,b.Z+b.Depth/2f);
            const float wall=0.6f,top=6f,doorWidth=2.4f,doorHeight=3.2f;
            Corners(p,w,d,top);
            Box(b.Use+" hall floor",p+Vector3.up*0.015f,new Vector3(w,0.09f,d),3);
            pavingCuts.Add(new Rect(p.x-w/2,p.z-d/2,w,d));
            float pier=w/2-wall-doorWidth/2;
            foreach(float side in new[]{-1f,1f})
            {
                Box(b.Use+" hall side wall",p+new Vector3(side*(w/2-wall/2),top/2,0),new Vector3(wall,top,d));
                Box(b.Use+" hall entry pier",p+new Vector3(side*(doorWidth/2+pier/2),top/2,-d/2+wall/2),new Vector3(pier,top,wall));
            }
            Box(b.Use+" hall back wall",p+new Vector3(0,top/2,d/2-wall/2),new Vector3(w-2*wall,top,wall));
            Box(b.Use+" hall door header",p+new Vector3(0,(top+doorHeight)/2,-d/2+wall/2),new Vector3(doorWidth,top-doorHeight,wall));
            Box(b.Use+" hall roof",p+Vector3.up*(top-0.15f),new Vector3(w,0.3f,d),1);
            PortalTrim(p+Vector3.back*(d/2),Quaternion.identity,doorWidth,doorHeight);
            // Parapet, open where the rampart stair lands on the roof.
            Vector3 landing=new Vector3(Plan.StairTop.x,0,Plan.StairTop.z);
            for(int i=0;i<b.Width;i++)
                foreach(float dz in new[]{-d/2+0.25f,d/2-0.25f})
                {
                    var merlon=p+new Vector3((i+0.5f)*S-w/2,6.55f,dz);
                    if(Vector3.Distance(new Vector3(merlon.x,0,merlon.z),landing)>2.6f)Box(b.Use+" hall merlon",merlon,new Vector3(0.9f,1.1f,0.5f));
                }
            foreach(float dx in new[]{-w/2+0.25f,w/2-0.25f})
                for(int i=1;i<b.Depth-1;i++)
                {
                    var merlon=p+new Vector3(dx,6.55f,(i+0.5f)*S-d/2);
                    if(Vector3.Distance(new Vector3(merlon.x,0,merlon.z),landing)>2.6f)Box(b.Use+" hall merlon",merlon,new Vector3(0.5f,1.1f,0.9f));
                }
            Vector3 floor=p+Vector3.up*0.06f;
            float ix=w/2-wall-0.6f, iz=d/2-wall-0.6f;
            if(b.Use=="Warehouse")
            {
                // 0.9.1 (owner): half the crates, a pace out from the back wall.
                int[] crates={24,25,26};
                for(int i=0;i<crates.Length;i++)PlaceFlat("Warehouse crates",205,crates[i],floor+new Vector3(-ix+0.8f+i*((2*ix-1.6f)/(crates.Length-1)),0,iz-0.7f),transform);
                Flats(floor,"Warehouse stores",new[]{
                    new Vector4(205,0,-ix,-1.6f),new Vector4(205,0,-ix,0.2f),new Vector4(205,0,ix,-1.6f),new Vector4(205,17,ix,0.4f),
                    new Vector4(205,18,ix-0.3f,1.8f),new Vector4(205,19,-ix+0.3f,1.8f),new Vector4(205,27,-4.6f,-iz+1.2f),
                    new Vector4(205,9,4.6f,-iz+1.0f),new Vector4(212,1,-ix+0.6f,-iz+0.6f),new Vector4(210,21,ix,-iz),new Vector4(210,21,-ix,iz-1.4f)});
                var table=Dining("Warehouse tally",floor+new Vector3(3.2f,0,0.4f),2.2f,true,1);
                PlaceFlat("Warehouse ledger candle",210,5,new Vector3(floor.x+3.2f,table.GetComponent<Renderer>().bounds.max.y-transform.position.y,floor.z+0.4f),transform);
            }
            else if(b.Use=="Barracks")
            {
                for(int i=0;i<4;i++)
                    foreach(float side in new[]{-1f,1f})
                        PlaceAlong("Hall barracks bunk",41000,floor+new Vector3(side*(ix-0.3f),0,-iz+2.2f+i*(2*iz-3.4f)/3),2.2f,false,transform);
                var table=Dining("Hall barracks",floor+new Vector3(0,0,2.0f),3.2f,true,2);
                PlaceFlat("Hall barracks candle",210,5,new Vector3(floor.x,table.GetComponent<Renderer>().bounds.max.y-transform.position.y,floor.z+2.0f),transform);
                Flats(floor,"Hall barracks kit",new[]{
                    new Vector4(211,14,-2.6f,iz),new Vector4(211,14,2.6f,iz),new Vector4(205,22,-ix+1.6f,iz),new Vector4(205,23,ix-1.6f,iz),
                    new Vector4(205,0,ix,-iz),new Vector4(210,21,-ix,-iz),new Vector4(210,21,0,iz)});
            }
            else throw new ArgumentException("Unknown fort hall use: "+b.Use);
        }

        const float CageTravel=1.44f;
        // Lever cage opening on its -x side. Defaults are the keep cages; Fort Bodius also builds a large pen (FortSpecial.cs).
        // height: 2.55 m keeps the old keep cages; yard cages (0.9.0) stand 3.3 m so a standing person fits.
        void Cage(int number, Vector3 p, float halfWidth=1.45f, float halfDepth=1.6f, float height=2.55f)
        {
            string label="Prison cage "+number;
            string id="prison-cage-"+number;
            const float doorWidth=1.36f;
            float front=p.x-halfWidth;
            Bars(label+" back",p+Vector3.right*halfWidth,halfDepth*2,height,true,transform);
            foreach(float z in new[]{-halfDepth,halfDepth})
                Bars(label+" end",p+Vector3.forward*z,halfWidth*2,height,false,transform);
            Bars(label+" front",new Vector3(front,p.y,p.z+doorWidth/2),halfDepth*2-doorWidth,height,true,transform);
            int roofBars=Mathf.RoundToInt(halfWidth*7);
            for(int i=0;i<=roofBars;i++)
                Box(label+" roof bar",p+new Vector3(-halfWidth+i*(halfWidth*2/roofBars),height,0),
                    new Vector3(0.065f,0.08f,halfDepth*2+0.08f),4);

            Vector3 closed=new Vector3(front-0.14f,p.y,p.z-halfDepth+doorWidth/2);
            Transform slider=MovingPart(label+" sliding gate",closed);
            var barrier=Bars(label+" door",Vector3.zero,doorWidth,height,true,slider);
            Vector3 post=new Vector3(front-0.30f,p.y,p.z+halfDepth-0.35f);
            Box(label+" lever post",post+Vector3.up*0.68f,new Vector3(0.23f,1.36f,0.23f),2);
            Box(label+" lever axle",post+new Vector3(-0.20f,1.1f,0),new Vector3(0.23f,0.12f,0.12f),4);
            Transform lever=MovingPart(label+" lever pivot",post+new Vector3(-0.30f,1.1f,0));
            var handle=Box(label+" lever",Vector3.up*0.17f,new Vector3(0.16f,0.42f,0.16f),4,lever);
            var mover=Session.AddMover(id,0,CageTravel,1.45f,0,false,value=>
            {
                slider.localPosition=closed+Vector3.forward*value;
                lever.localRotation=Quaternion.AngleAxis(Mathf.Lerp(25,-15,value/CageTravel),Vector3.forward);
            },()=>PlayerObstructs(barrier));
            MotionSound(slider,mover,CageTravel,SoundClips.ActivateGrind,SoundClips.ActivateGrind);AudioAt(handle.transform);
            Session.AddTrigger(handle,id+"-lever",false,()=>{ Click(handle.transform);mover.Toggle(); });
            PlaceAlong(label+" bench",41105,p+Vector3.right*0.55f,1.7f,false,transform,0.46f);
            // Prisoners may wait here (FortPrisoners.cs): one in a small cage, a few spread over a large pen's floor.
            var places=new List<Vector3>();
            if(halfWidth>=2)for(float x=-halfWidth+0.8f;x<=halfWidth-0.6f;x+=1.3f)for(float z=-halfDepth+0.8f;z<=halfDepth-0.8f;z+=1.4f)places.Add(p+new Vector3(x,0,z));
            else places.Add(p+Vector3.right*0.2f);
            // 0.9.1: the way out, through the doorway on the -x side and two paces clear of the bars.
            float doorZ=p.z-halfDepth+doorWidth/2;
            var exit=new[]{new Vector3(front+0.55f,p.y,doorZ),new Vector3(front-1.9f,p.y,doorZ)};
            CageSpots.Add(new CageSpot{Id=id,Floor=p+Vector3.right*0.2f,Places=places.ToArray(),Mover=mover,OpenAt=CageTravel*0.6f,Exit=exit});
        }

        BoxCollider Bars(string name, Vector3 floor, float width, float height, bool alongZ, Transform parent)
        {
            var panel=new GameObject(name).transform;
            panel.SetParent(parent,false);
            panel.localPosition=floor;
            var rotation=Quaternion.Euler(0,alongZ ? 90 : 0,0);
            Vector3 axis=rotation*Vector3.right;
            int gaps=Mathf.CeilToInt(width/0.23f);
            for(int i=0;i<=gaps;i++)
            {
                var bar=Box(name+" upright",axis*((i/(float)gaps-0.5f)*(width-0.07f))+Vector3.up*(height/2),
                    new Vector3(0.065f,height,0.065f),4,panel,rotation);
                bar.GetComponent<Collider>().enabled=false;
            }
            foreach(float y in new[]{0.12f,height-0.12f})
            {
                var bar=Box(name+" crossbar",Vector3.up*y,new Vector3(width,0.09f,0.09f),4,panel,rotation);
                bar.GetComponent<Collider>().enabled=false;
            }
            var collider=panel.gameObject.AddComponent<BoxCollider>();
            collider.center=Vector3.up*(height/2);
            collider.size=alongZ ? new Vector3(0.09f,height,width) : new Vector3(width,height,0.09f);
            return collider;
        }

        Transform MovingPart(string name, Vector3 position)
        {
            var part=new GameObject(name).transform;
            part.SetParent(transform,false);
            part.localPosition=position;
            movingGeometry.Add(part);
            return part;
        }

        static bool PlayerObstructs(Collider part)
        {
            var player=GameManager.Instance.PlayerObject;
            return player!=null && part.bounds.Intersects(player.GetComponent<CharacterController>().bounds);
        }

        void BuildBarracks(Vector3 p, bool pathToStair=true)
        {
            const float width=9f, depth=6.2f, height=3.45f, wall=0.32f, doorWidth=1.5f, doorHeight=2.5f;
            const float pitchRise=1.35f;
            float front=p.z-depth/2, sideWidth=(width-doorWidth)/2;
            Box("Barracks floor",p+Vector3.up*0.015f,new Vector3(width,0.09f,depth),3);
            pavingCuts.Add(new Rect(p.x-width/2,front,width,depth));
            if(pathToStair)Path(new Vector3(p.x,0,StairFoot.z),new Vector3(p.x,0,front),2);
            foreach(float side in new[]{-1f,1f})
            {
                Box("Barracks side wall",p+new Vector3(side*(width/2-wall/2),height/2,0),new Vector3(wall,height,depth));
                Box("Barracks entry pier",p+new Vector3(side*(width-sideWidth-wall)/2,height/2,-depth/2+wall/2),
                    new Vector3(sideWidth-wall,height,wall));
                float angle=Mathf.Atan2(pitchRise,width/2)*Mathf.Rad2Deg;
                float slope=Mathf.Sqrt(width*width/4+pitchRise*pitchRise);
                Box("Barracks timber roof",p+new Vector3(side*width/4,height+pitchRise/2,0),
                    new Vector3(slope,0.16f,depth+0.34f),2,null,Quaternion.Euler(0,0,-side*angle));
            }
            Box("Barracks back wall",p+new Vector3(0,height/2,depth/2-wall/2),new Vector3(width-2*wall,height,wall));
            Box("Barracks door header",p+new Vector3(0,(height+doorHeight)/2,-depth/2+wall/2),
                new Vector3(doorWidth,height-doorHeight,wall));
            PortalTrim(p+Vector3.back*(depth/2),Quaternion.identity,doorWidth,doorHeight);
            Box("Barracks ridge cap",p+Vector3.up*(height+pitchRise),new Vector3(0.20f,0.18f,depth+0.34f),2);
            BarracksGables(p,width,depth,height,pitchRise);

            var hinge=MovingPart("Barracks door hinge",new Vector3(p.x-doorWidth/2+0.02f,p.y,front+0.19f));
            var leaf=Box("Barracks plank door",new Vector3((doorWidth-0.04f)/2,doorHeight/2,0),
                new Vector3(doorWidth-0.04f,doorHeight-0.12f,0.15f),2,hinge);
            foreach(float y in new[]{0.53f,1.94f})
                Box("Barracks door iron strap",new Vector3(0.72f,y,-0.083f),new Vector3(1.35f,0.10f,0.028f),4,hinge)
                    .GetComponent<Collider>().enabled=false;
            foreach(float z in new[]{-0.095f,0.095f})
                Box("Barracks door handle",new Vector3(1.23f,1.18f,z),new Vector3(0.12f,0.24f,0.075f),4,hinge)
                    .GetComponent<Collider>().enabled=false;
            var doorCollider=leaf.GetComponent<Collider>();
            var mover=Session.AddMover("barracks-door",0,90,100,0,false,
                angle=>hinge.localRotation=Quaternion.Euler(0,-angle,0),()=>PlayerObstructs(doorCollider));
            MotionSound(hinge,mover,90,SoundClips.NormalDoorOpen,SoundClips.NormalDoorClose);
            Session.AddTrigger(leaf,"barracks-door-handle",false,()=>mover.Toggle());

            foreach(float side in new[]{-1f,1f})foreach(float z in new[]{-1.2f,1.25f})
                PlaceAlong("Barracks bunk",41000,p+new Vector3(side*3.4f,0.06f,z),2.25f,false,transform);
            Dining("Barracks",p+new Vector3(0,0.06f,1.95f),1.75f,true,1);
            PlaceFlat("Barracks kit rack",211,14,p+new Vector3(1.8f,0.06f,2.55f),transform);
            PlaceFlat("Barracks candle",210,21,p+new Vector3(1.85f,0.06f,-1.9f),transform);
        }

        void BarracksGables(Vector3 p, float width, float depth, float height, float rise, int surface = 0, string name = "Barracks masonry gables")
        {
            var mesh=new Mesh { name=name };
            Vector3[] face={
                p+new Vector3(-width/2,height,-depth/2),p+new Vector3(0,height+rise,-depth/2),p+new Vector3(width/2,height,-depth/2),
                p+new Vector3(-width/2,height,depth/2),p+new Vector3(0,height+rise,depth/2),p+new Vector3(width/2,height,depth/2),
            };
            var vertices=new Vector3[12];
            var uv=new Vector2[12];
            var triangleUv=new[]{Vector2.zero,new Vector2(width/4,rise/2),new Vector2(width/2,0)};
            for(int i=0;i<vertices.Length;i++) { vertices[i]=face[i%6];uv[i]=triangleUv[i%3]; }
            mesh.vertices=vertices;
            mesh.triangles=new[]{0,1,2,3,5,4,6,8,7,9,10,11};
            mesh.uv=uv;
            mesh.RecalculateNormals();mesh.RecalculateBounds();owned.Add(mesh);
            var gables=new GameObject(name);
            gables.transform.SetParent(transform,false);
            gables.AddComponent<MeshFilter>().sharedMesh=mesh;
            gables.AddComponent<MeshRenderer>().sharedMaterial=Surface(surface);
            gables.AddComponent<MeshCollider>().sharedMesh=mesh;
        }

        GameObject PlaceModel(string name, uint model, Vector3 floor, float width, float yaw, Transform parent)
        {
            var prop=GameObjectHelper.CreateDaggerfallMeshGameObject(model,parent,ignoreCollider:true);
            var mesh=prop.GetComponent<MeshFilter>().sharedMesh;
            if(mesh==null)throw new InvalidOperationException("Missing decoration model "+model);
            owned.Add(mesh);
            prop.name=name;
            prop.transform.localPosition=Vector3.zero;
            prop.transform.localRotation=Quaternion.Euler(0,yaw,0);
            var renderer=prop.GetComponent<Renderer>();
            var bounds=renderer.bounds;
            prop.transform.localScale*=width/Mathf.Max(bounds.size.x,bounds.size.z);
            Settle(prop,floor);
            return prop;
        }

        // 0.9.1 (owner): a candle or candelabra standing on the floor beside a table goes on the table top.
        void CandlesOnTables()
        {
            var tables=GetComponentsInChildren<DaggerfallMesh>().Where(m=>m.name.EndsWith(" table")).Select(m=>m.GetComponent<Renderer>()).ToList();
            foreach(var flat in GetComponentsInChildren<Billboard>())
            {
                if(flat.Summary.Archive!=TextureReader.LightsTextureArchive || (flat.Summary.Record!=5 && flat.Summary.Record!=21))continue;
                var r=flat.GetComponent<Renderer>();if(r==null)continue;Vector3 foot=new Vector3(r.bounds.center.x,r.bounds.min.y,r.bounds.center.z);
                foreach(var t in tables)
                {
                    var b=t.bounds;if(Mathf.Abs(b.min.y-foot.y)>0.3f || foot.y>b.max.y-0.2f)continue;   // on this table's floor, not already on top
                    Vector3 near=new Vector3(Mathf.Clamp(foot.x,b.min.x+0.25f,b.max.x-0.25f),b.max.y,Mathf.Clamp(foot.z,b.min.z+0.25f,b.max.z-0.25f));
                    if(new Vector2(near.x-foot.x,near.z-foot.z).magnitude>2.5f)continue;
                    if(GetComponentsInChildren<Billboard>().Any(o=>o!=flat && o.GetComponent<Renderer>()!=null && Vector3.Distance(o.GetComponent<Renderer>().bounds.center,near+Vector3.up*0.2f)<0.6f))
                        near.x=Mathf.Clamp(near.x+(near.x<b.center.x ? 0.7f : -0.7f),b.min.x+0.25f,b.max.x-0.25f);
                    flat.transform.position+=near-foot;break;
                }
            }
        }
        GameObject PlaceFlat(string name, int archive, int record, Vector3 floor, Transform parent)
        {
            var prop=GameObjectHelper.CreateDaggerfallBillboardGameObject(archive,record,parent);
            owned.Add(prop.GetComponent<MeshFilter>().sharedMesh);
            prop.name=name;
            prop.transform.position=transform.TransformPoint(floor);
            RMBLayout.AlignBillboardToBase(prop);
            foreach(var collider in prop.GetComponentsInChildren<Collider>())collider.enabled=false;
            var dfu=DaggerfallUnity.Instance;
            if(archive==TextureReader.LightsTextureArchive && dfu.Option_ImportLightPrefabs && dfu.Option_CityLightPrefab!=null)
            {
                var flame=prop.GetComponent<Billboard>();
                var lightPosition=prop.transform.position+Vector3.up*(flame.Summary.Size.y*0.35f);
                GameObjectHelper.InstantiatePrefab(dfu.Option_CityLightPrefab.gameObject,name+" light",parent,lightPosition);
            }
            return prop;
        }
    }
}
