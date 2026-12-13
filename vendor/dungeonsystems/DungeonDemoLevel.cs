using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;
using DungeonSystems;

namespace DungeonSystemsDemo
{
    public partial class DungeonDemoLevel : MonoBehaviour
    {
        public DungeonSession Session;
        public DungeonMover ChapelGate, VaultGate;
        public DungeonPlatform Hoist;
        public DungeonDelay BellDelay, LeverCooldown;
        public DungeonTrigger BellLever, HoistButton, LowerCall, UpperCall, VaultLever, InnerVaultLever, VentsSealed, Offering, Treasure;
        public DungeonWindow Window;
        public DungeonHazard Vents;
        public GameObject BellHandle, VaultHandle, HoistHandle;
        readonly Dictionary<string,Material> materials = new Dictionary<string,Material>();
        readonly List<UnityEngine.Object> owned = new List<UnityEngine.Object>();
        readonly List<Renderer> ventGrates = new List<Renderer>();
        DungeonDemoMod host;
        Transform liftGeometry;
        Renderer bellLamp, vaultLamp;
        Material lettering;

        public Vector3 Point(float x, float y, float z) { return transform.TransformPoint(new Vector3(x,y,z)); }
        Material Surface(string name)
        {
            Material material;
            if (materials.TryGetValue(name,out material)) return material;
            var keys = new[] {"Med_C1_Main","Med_C1_Alt","Med_Wood1","Mosaic1","stone_floor_1","Metal1","Rust1"};
            var archives = new[] {133,120,171,128,132,119,154}; var records = new[] {0,0,0,1,1,0,2};
            int index = Array.IndexOf(keys,name); if(index < 0) throw new ArgumentException("Unknown demo surface: " + name);
            var texture = DungeonArt.Vanilla(archives[index],records[index]);
            if(texture == null) throw new InvalidOperationException("Missing native demo texture: " + name);
            material = new Material(Shader.Find("Daggerfall/Default")); material.mainTexture = texture;
            materials.Add(name,material); owned.Add(material); return material;
        }
        GameObject Box(string name, Vector3 centre, Vector3 size, string texture = "Med_C1_Main", Transform parent = null)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube); go.name = name;
            go.transform.SetParent(parent ?? transform,false); go.transform.localPosition = centre; go.transform.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = Surface(texture);
            var mesh = go.GetComponent<MeshFilter>().mesh; owned.Add(mesh);
            var vertices = mesh.vertices; var normals = mesh.normals; var uv = mesh.uv;
            for (int i = 0; i < uv.Length; i++)
            {
                Vector3 v = Vector3.Scale(vertices[i],size);
                uv[i] = Mathf.Abs(normals[i].y) > 0.5f ? new Vector2(v.x,v.z) / 2 :
                    Mathf.Abs(normals[i].x) > 0.5f ? new Vector2(v.z,v.y) / 2 : new Vector2(v.x,v.y) / 2;
            }
            mesh.uv = uv; return go;
        }
        void Block(string name, float x,float y,float z,float w,float h,float d,string texture = "Med_C1_Main")
        { Box(name,new Vector3(x,y,z),new Vector3(w,h,d),texture); }
        void LightAt(float x,float y,float z,Color colour,float range = 8)
        {
            var go = new GameObject("Chapel light"); go.transform.SetParent(transform,false); go.transform.localPosition = new Vector3(x,y,z);
            var light = go.AddComponent<Light>(); light.type = LightType.Point; light.color = colour; light.range = range; light.intensity = 1.8f;
        }
        GameObject Model(uint id,float x,float floor,float z,float width,float height,float depth,float yaw = 0)
        {
            var go = GameObjectHelper.CreateDaggerfallMeshGameObject(id,transform);
            go.transform.localPosition = Vector3.zero; go.transform.localRotation = Quaternion.Euler(0,yaw,0);
            var renderer = go.GetComponent<Renderer>(); var b = renderer.bounds;
            float scale = Mathf.Min(width / b.size.x,height / b.size.y,depth / b.size.z);
            go.transform.localScale = Vector3.one * scale; b = renderer.bounds;
            go.transform.position += Point(x,floor,z) - new Vector3(b.center.x,b.min.y,b.center.z);
            return go;
        }
        void Plaque(string title,string text,Vector3 position,float yaw = 0)
        {
            var go = Box(title,position,new Vector3(3.2f,0.75f,0.12f),"Med_Wood1");
            go.transform.localRotation = Quaternion.Euler(0,yaw,0);
            var label = new GameObject(title + " lettering"); label.transform.SetParent(go.transform,false);
            // Keep lettering in metres, independent of the plaque's cube dimensions.
            label.transform.SetParent(transform,true); label.transform.localScale = Vector3.one;
            label.transform.position = go.transform.position - go.transform.forward * 0.075f;
            var mesh = label.AddComponent<TextMesh>(); mesh.text = title; mesh.anchor = TextAnchor.MiddleCenter;
            mesh.alignment = TextAlignment.Center; mesh.fontSize = 48; mesh.characterSize = 0.04f;
            if(lettering == null)
            {
                mesh.font.RequestCharactersInTexture("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'- ",48);
                lettering = new Material(host.Assets.GetAsset<Shader>("ChapelLettering.shader")); lettering.mainTexture = mesh.font.material.mainTexture;
                lettering.color = new Color(1,0.88f,0.61f); owned.Add(lettering);
            }
            label.GetComponent<Renderer>().sharedMaterial = lettering;
            Session.AddTrigger(go,"plaque:" + title,false,() => DaggerfallUI.MessageBox(text));
        }
        GameObject Handle(string name,Vector3 position,Transform parent = null)
        {
            var plate = Box(name + " backplate",position,new Vector3(0.5f,0.7f,0.12f),"Metal1",parent);
            var knob = Box(name,position + Vector3.back * 0.18f,new Vector3(0.25f,0.48f,0.25f),"Rust1",parent);
            // The front handle is the complete native use/attack target.
            plate.GetComponent<Collider>().enabled = false;
            return knob;
        }
        void Exit(float z)
        {
            var door = Box("Return to the outside world",new Vector3(0,1.4f,z),new Vector3(2.4f,2.8f,0.2f),"Metal1");
            var material = new Material(door.GetComponent<Renderer>().sharedMaterial); material.color = new Color(0.15f,0.65f,1); owned.Add(material);
            door.GetComponent<Renderer>().sharedMaterial = material;
            Session.AddTrigger(door,z < 5 ? "entry-return" : "vault-return",false,host.Return);
            LightAt(0,2,z-1,new Color(0.25f,0.6f,1),5);
        }
        bool DoorwayOccupied(float z)
        {
            var player = GameManager.Instance.PlayerObject.GetComponent<CharacterController>();
            return player.bounds.Intersects(new Bounds(Point(0,1.7f,z),new Vector3(4.6f,3.6f,1.4f)));
        }
        public bool InVents()
        {
            var p = transform.InverseTransformPoint(GameManager.Instance.PlayerObject.transform.position);
            return !VentsSealed.Used && Mathf.Abs(p.x) < 1.5f && p.z > 32.5f && p.z < 35.5f && p.y > -4.1f && p.y < -1;
        }

        public void Build(DungeonDemoMod source)
        {
            host = source; Session = DungeonSystemsMod.Instance.Open(gameObject,"dungeonsystems:demo-v1");
            Block("Chapel paving",0,-0.25f,9,12,0.5f,18,"stone_floor_1");
            var aisle = Box("Inlaid processional aisle",new Vector3(0,0.008f,10),new Vector3(2.8f,0.01f,15),"Mosaic1"); aisle.GetComponent<Collider>().enabled = false;
            Block("West dungeon_systems_demo wall",-6.25f,4,9,0.5f,8,18.5f);
            Block("South dungeon_systems_demo wall",0,4,-0.25f,12.5f,8,0.5f);
            Block("East wall south",6.25f,4,4.4f,0.5f,8,8.8f);
            Block("East wall north",6.25f,4,14.6f,0.5f,8,6.8f);
            Block("Window lintel",6.25f,5.4f,10,0.5f,5.2f,2.4f);
            Block("Chapel ceiling",0,8.2f,9,12.5f,0.4f,18.5f,"Med_C1_Alt");
            foreach (float z in new[] {4f,9f,14f})
            {
                Block("Roof tie beam",0,6.8f,z,12,0.45f,0.5f,"Med_Wood1");
                foreach (float x in new[] {-5.6f,5.6f}) Block("Stone pier",x,3,z,0.7f,6,0.8f,"Med_C1_Alt");
                LightAt(0,3.5f,z,new Color(1,0.8f,0.55f),10);
            }
            foreach (float z in new[] {6f,9f,12f})
                foreach (float x in new[] {-3.3f,3.3f})
                {
                    Block("Oak pew seat",x,0.45f,z,2.7f,0.22f,0.65f,"Med_Wood1");
                    Block("Oak pew back",x,0.85f,z-0.35f,2.7f,0.9f,0.16f,"Med_Wood1");
                    foreach (float dx in new[] {-1f,1f}) Block("Pew foot",x+dx,0.2f,z,0.18f,0.4f,0.5f,"Med_Wood1");
                }
            Model(51110,0,0,15.8f,2.8f,1.5f,1.3f);
            Exit(0.3f);
            Plaque("THE CLOCKWORK CHAPEL","The last keeper's note:\n\nThe bell opens the crypt. Its brass handle answers a hand, a blade or an arrow. Let the bell finish its count.\n\nBelow, the ash vents guard the hoist. Keep to the sides until you can close them. Ride the hoist to the reliquary, and give its door time to rise.\n\nBlue doors return you to the place you entered. Nothing here requires a spell or a key.",new Vector3(-5.85f,1.6f,2.7f),270);
            // Side chamber has a real opening; the library window supplies frame, pane and saved breakage.
            Window = DungeonWindow.Create(Session,"vestry-window",transform,1); Window.transform.localPosition = new Vector3(6.25f,0,10); Window.transform.localRotation = Quaternion.Euler(0,90,0);
            Block("Vestry floor",8.5f,-0.25f,10,5,0.5f,6,"stone_floor_1");
            Block("Vestry east wall",11.25f,2,10,0.5f,4,6.5f);
            foreach(float z in new[] {6.75f,13.25f}) Block("Vestry side wall",8.75f,2,z,5.5f,4,0.5f);
            Block("Vestry ceiling",8.75f,4.2f,10,5.5f,0.4f,6.5f,"Med_Wood1");
            var coffer = Model(41811,9.5f,0,10,1.5f,1,1.2f,90); LightAt(9,2.7f,10,new Color(0.45f,0.65f,1),6);
            float cofferTop = coffer.GetComponent<Renderer>().bounds.max.y-transform.position.y;
            var offering = Box("Keeper's hidden offering",new Vector3(9.5f,cofferTop+0.08f,10),new Vector3(1.6f,0.16f,1.3f),"Metal1");
            Offering = Session.AddTrigger(offering,"vestry-offering",true,() => Reward(40,"The keeper left forty gold pieces for a curious visitor."));
            Plaque("THE KEEPER'S WINDOW","The keeper's offering lies beyond the glass. Strike the pane, then step or jump through the frame. The frame itself is solid.",new Vector3(5.85f,3.45f,10),90);
            // Paired translating doors share one saved scalar, preserving their alignment.
            foreach(float x in new[] {-4f,4f}) Block("Crypt gate side wall",x,4,18.25f,4,8,0.5f);
            Block("Crypt gate lintel",0,5.75f,18.25f,4,4.5f,0.5f);
            var left = Box("Bell gate left",new Vector3(-1,1.75f,18),new Vector3(2,3.5f,0.3f),"Med_Wood1");
            var right = Box("Bell gate right",new Vector3(1,1.75f,18),new Vector3(2,3.5f,0.3f),"Med_Wood1");
            ChapelGate = Session.AddMover("dungeon_systems_demo-gate",0,2.05f,0.8f,0,false,v => { left.transform.localPosition = new Vector3(-1-v,1.75f,18); right.transform.localPosition = new Vector3(1+v,1.75f,18); },() => DoorwayOccupied(18));
            BellDelay = Session.AddDelay("bell-delay",3,ChapelGate.OpenPermanently);
            BellHandle = Handle("Bell handle",new Vector3(-2.7f,1.5f,17.8f));
            BellLever = Session.AddAttackTrigger(BellHandle,"bell-lever",true,() => { BellDelay.StartCountdown(); DaggerfallUI.Instance.PlayOneShot(SoundClips.Bells); DaggerfallUI.AddHUDText("The bell mechanism counts three beats...",4); });
            bellLamp = Box("Bell indicator",new Vector3(-2.7f,2.1f,17.7f),Vector3.one*0.18f,"Metal1").GetComponent<Renderer>();
            Plaque("RING THE BELL","Use or strike the brass handle. After three seconds, both crypt doors slide into their wall pockets. This gate stays open.",new Vector3(-3.8f,2.9f,17.8f));
            Block("Crypt stair threshold",0,-0.15f,18.125f,4,0.3f,0.25f,"stone_floor_1");
            for(int i = 0; i < 20; i++) Block("Crypt stair " + i,0,-0.2f*(i+1)-0.15f,18.5f+i*0.5f,4,0.3f,0.5f,"stone_floor_1");
            foreach(float x in new[] {-2.25f,2.25f}) Block("Stair passage wall",x,1,23.5f,0.5f,10,10.5f);
            for(int i = 0; i < 5; i++) Block("Stepped passage vault",0,4.2f-i*0.8f,19.25f+i*2,4,0.4f,2,"Med_C1_Alt");
            LightAt(0,1.8f,23,new Color(1,0.6f,0.25f),8);
            Block("Crypt floor",0,-4.25f,33,12,0.5f,10,"stone_floor_1");
            foreach(float x in new[] {-6.25f,6.25f}) Block("Crypt side wall",x,-0.8f,33,0.5f,6.4f,10.5f,"Med_C1_Alt");
            foreach(float x in new[] {-4f,4f})
            {
                Block("Crypt entrance wall",x,-0.8f,28,4,6.4f,0.5f,"Med_C1_Alt");
                Block("Crypt hoist wall",x,-0.8f,38.25f,4,6.4f,0.5f,"Med_C1_Alt");
                Model(41319,x,-4,31,1.7f,1.3f,2.3f); Model(41320,x,-4,36,1.7f,1.3f,2.3f);
                LightAt(x,-1.2f,33,new Color(1,0.55f,0.2f),7);
            }
            Block("Crypt ceiling",0,2.6f,33,12.5f,0.4f,10.5f,"Med_C1_Alt");
            VentsSealed = Session.AddTrigger(gameObject,"vents-sealed",true,() => DaggerfallUI.AddHUDText("The ash vents fall silent.",3));
            for(int i = 0; i < 3; i++)
            {
                var grate = Box("Hot ash grate",new Vector3(0,-3.99f,33+i),new Vector3(3,0.02f,0.8f),"Rust1"); grate.GetComponent<Collider>().enabled = false;
                var material = new Material(grate.GetComponent<Renderer>().sharedMaterial); owned.Add(material); grate.GetComponent<Renderer>().sharedMaterial = material; ventGrates.Add(grate.GetComponent<Renderer>());
                LightAt(0,-3.3f,33+i,new Color(1,0.25f,0.07f),3);
            }
            Vents = gameObject.AddComponent<DungeonHazard>(); Vents.Configure(1,InVents,() => GameManager.Instance.PlayerEntity.DecreaseHealth(3));
            Plaque("ASH BELOW - KEEP TO THE SIDES","The orange grates scorch anyone standing on them: three health each second. The brass lower hoist control seals the vents permanently. There is a safe path along either side.",new Vector3(-5.85f,-2.3f,33),270);
            foreach(float x in new[] {-2.25f,2.25f}) Block("Hoist shaft wall",x,0.5f,40,0.5f,10,4,"Med_C1_Alt");
            Block("Hoist pit floor",0,-4.65f,40,4,0.3f,4,"stone_floor_1");
            Block("Hoist lower north stop",0,-2.3f,42.25f,4,4.1f,0.5f,"Med_C1_Alt");
            Block("Hoist upper south guard",0,1.5f,37.8f,4,3,0.3f,"Med_Wood1");
            Block("Hoist shaft ceiling",0,5.7f,40,4.5f,0.4f,4.5f,"Med_Wood1");
            liftGeometry = new GameObject("Oak hoist geometry").transform; liftGeometry.SetParent(transform,false);
            Box("Hoist deck",new Vector3(0,-4.2f,40),new Vector3(3.8f,0.4f,3.8f),"Med_Wood1",liftGeometry);
            foreach(float x in new[] {-1.7f,1.7f}) Box("Hoist side rail",new Vector3(x,-3.6f,40),new Vector3(0.15f,0.8f,3.6f),"Med_Wood1",liftGeometry);
            HoistHandle = Handle("Hoist travelling control",new Vector3(-1.45f,-2.6f,40.4f),liftGeometry);
            HoistButton = Session.AddAttackTrigger(HoistHandle,"hoist-button",false,() => Hoist.Motion.Toggle());
            Hoist = Session.AddPlatform("crypt-hoist",liftGeometry,Vector3.up*4,1);
            LowerCall = Session.AddAttackTrigger(Handle("Lower hoist control",new Vector3(-1.5f,-2.6f,37.7f)),"lower-call",false,() => { VentsSealed.TryActivate(); Hoist.Motion.MoveTo(0,1); });
            UpperCall = Session.AddAttackTrigger(Handle("Upper hoist control",new Vector3(-1.5f,1.4f,42.3f)),"upper-call",false,() => Hoist.Motion.MoveTo(4,1));
            Plaque("HOIST - CONTROL ON BOARD","Use the lower brass control to seal the vents and call the hoist down. Step onto its oak deck. Use or strike the travelling control to ride up. Use it again to descend. Both landings have call controls.",new Vector3(-4,-2.3f,37.8f));
            foreach(float z in new[] {47f,57f})
            {
                Block("Reliquary paving",0,-0.25f,z,12,0.5f,10,"stone_floor_1");
                Block("Reliquary ceiling",0,5.2f,z,12.5f,0.4f,10,"Med_Wood1");
                foreach(float x in new[] {-6.25f,6.25f}) Block("Reliquary wall",x,2.5f,z,0.5f,5,10.5f);
                LightAt(-3,3,z,new Color(1,0.7f,0.4f),9); LightAt(3,3,z,new Color(0.45f,0.65f,1),9);
            }
            foreach(float x in new[] {-4f,4f})
            {
                Block("Upper landing south wall",x,2.5f,42,4,5,0.5f);
                Block("Reliquary gate wall",x,2.5f,52,4,5,0.5f);
            }
            Block("Reliquary door pocket",0,4.3f,52,4,1.4f,0.5f);
            Block("Reliquary north wall",0,2.5f,62.25f,12.5f,5,0.5f);
            var gate = Box("Timed reliquary door",new Vector3(0,1.75f,52),new Vector3(4,3.5f,0.3f),"Metal1");
            VaultGate = Session.AddMover("reliquary-door",0,3.6f,1.8f,8,true,v => gate.transform.localPosition = new Vector3(0,1.75f+v,52),() => DoorwayOccupied(52));
            LeverCooldown = Session.AddDelay("reliquary-cooldown",2,() => {});
            VaultHandle = Handle("Reliquary outer handle",new Vector3(-2.7f,1.5f,51.6f));
            Action release = () => { VaultGate.Open(); LeverCooldown.StartCountdown(); DaggerfallUI.Instance.PlayOneShot(SoundClips.ActivateGears); DaggerfallUI.AddHUDText("The reliquary opens for eight seconds. Its doorway is safe to stand in.",5); };
            VaultLever = Session.AddAttackTrigger(VaultHandle,"reliquary-outer",false,release,() => !LeverCooldown.State.Running);
            var inner = Handle("Reliquary inner handle",new Vector3(-2.7f,1.5f,52.5f)); inner.transform.localRotation = Quaternion.Euler(0,180,0);
            InnerVaultLever = Session.AddAttackTrigger(inner,"reliquary-inner",false,release,() => !LeverCooldown.State.Running);
            vaultLamp = Box("Reliquary indicator",new Vector3(-2.7f,2.1f,51.6f),Vector3.one*0.18f,"Metal1").GetComponent<Renderer>();
            Plaque("THE EIGHT-SECOND SEAL","Use or strike the brass handle. The door rises, waits eight seconds, then closes. A two-second cooldown prevents repeated strikes from restarting it immediately. The inside handle opens it too; the doorway reopens safely if occupied.",new Vector3(-5.85f,1.6f,47),270);
            Model(62323,-4,0,58,2,3.5f,2); Model(62325,4,0,58,2,3.5f,2);
            var altar = Model(51111,0,0,58,3,1.5f,1.3f);
            float altarTop = altar.GetComponent<Renderer>().bounds.max.y-transform.position.y;
            var chest = Box("Reliquary reward",new Vector3(0,altarTop+0.25f,58),new Vector3(1.1f,0.5f,0.7f),"Med_Wood1");
            Treasure = Session.AddTrigger(chest,"reliquary-reward",true,() => Reward(150,"The reliquary yields 150 gold pieces. The keeper's work is complete. The blue door beyond returns you home."));
            Exit(61.9f); Plaque("THE KEEPER'S LEGACY","You have followed the dungeon_systems_demo's old machinery: the counted bell, the paired gate, the ash vents, the travelling hoist and the timed seal. Claim the offering on the altar, then use the blue door behind it to return home.\n\nThe keeper's window holds one more secret.",new Vector3(0,3.5f,61.8f));
            foreach(var lamp in new[] {bellLamp,vaultLamp}) { var material = new Material(lamp.sharedMaterial); lamp.sharedMaterial = material; owned.Add(material); }
            BuildWorkshop();
            Physics.SyncTransforms();
        }
        void Reward(int gold,string message)
        {
            GameManager.Instance.PlayerEntity.GoldPieces += gold; DaggerfallUI.AddHUDText(message,7);
        }
        void Update()
        {
            if (BellLever == null) return;
            bellLamp.sharedMaterial.color = BellLever.Used ? new Color(0.3f,1,0.5f) : new Color(1,0.65f,0.12f);
            vaultLamp.sharedMaterial.color = LeverCooldown.State.Running ? Color.red : new Color(0.3f,1,0.5f);
            foreach(var grate in ventGrates) grate.sharedMaterial.color = VentsSealed.Used ? Color.gray : new Color(1,0.35f,0.12f);
        }
        void OnDestroy() { foreach(var asset in owned) if(asset != null) Destroy(asset); }
    }
}
