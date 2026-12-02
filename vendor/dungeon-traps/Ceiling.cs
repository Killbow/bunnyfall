using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace DungeonTraps
{
    /// <summary>
    /// A spiked ceiling over a closed room. When the player (only the player) walks in, every door of the room slams shut
    /// and locks, spikes slide out of the ceiling and it comes down, reaching head height after CeilingSeconds and
    /// crushing whoever is still under it. A small lever somewhere on the walls stops it; so does getting out through
    /// a door (pick the lock, cast Open, bash it). Either way it rises again, the doors unlock, and it stays harmless.
    /// </summary>
    public class CeilingTrap : Trap
    {
        protected const float SlabThickness = 0.25f, SpikeLength = 0.5f, Spacing = 0.6f;
        protected const float HeadHeight = 1.8f, LowestTips = 0.4f, HitInterval = 0.6f, TriggerDepth = 1.5f;
        /// <summary>Lock strength of the slammed doors (DFU's lockpicking scale).</summary>
        const int LockValue = 10;

        public CeilingRoom Room;
        /// <summary>0 waiting, 1 coming down, 2 beaten (an int: DFU cannot load fields of the mod's own enums).</summary>
        public int State;
        public string BeatenBy = "";
        public Vector3 SwitchPoint;
        Transform slab;
        MeshRenderer spikesRenderer;
        float top, nextPoll;
        protected float speed, nextGrind;
        bool square;
        readonly Dictionary<DaggerfallActionDoor, int> doorLocks = new Dictionary<DaggerfallActionDoor, int>();
        protected readonly Dictionary<DaggerfallEntityBehaviour, float> nextHit = new Dictionary<DaggerfallEntityBehaviour, float>();

        public override TrapKind Kind { get { return square ? TrapKind.SquareCeiling : TrapKind.RectCeiling; } }
        public override bool Hideable { get { return false; } }
        /// <summary>Height of the spike tips above the floor.</summary>
        public float TipHeight { get { return slab != null ? slab.position.y - SlabThickness / 2f - SpikeLength - Room.Center.y : Room.Height; } }
        public bool DoorsLocked
        {
            get
            {
                foreach (DaggerfallActionDoor d in Room.Doors)
                    if (d != null && !d.IsLocked)
                        return false;
                return true;
            }
        }

        public void Setup(int seed, CeilingRoom room, Material ceilingMaterial)
        {
            Init(seed);
            Room = room;
            square = room.Square;
            transform.position = room.Center;
            transform.rotation = room.Rotation;
            top = room.CeilingY - 0.01f - SlabThickness / 2f;

            // No collider: a moving solid would jam the player's collision as it comes down.
            GameObject s = MakeVisual(PrimitiveType.Cube, "CeilingSlab", ceilingMaterial, new Color(0.85f, 0.83f, 0.8f));
            s.transform.localScale = new Vector3(room.HalfX * 2f - 0.08f, SlabThickness, room.HalfZ * 2f - 0.08f);
            slab = s.transform;
            slab.position = new Vector3(room.Center.x, top, room.Center.z);
            GameObject sp = new GameObject("CeilingSpikes");
            sp.layer = VisualLayer;
            sp.transform.SetParent(slab, false);
            // The slab is scaled; undo that so the spikes keep their own shape.
            sp.transform.localScale = new Vector3(1f / slab.localScale.x, 1f / slab.localScale.y, 1f / slab.localScale.z);
            sp.transform.localPosition = Vector3.zero;
            sp.AddComponent<MeshFilter>().sharedMesh = SpikeMesh(room.HalfX - 0.15f, room.HalfZ - 0.15f);
            spikesRenderer = sp.AddComponent<MeshRenderer>();
            spikesRenderer.sharedMaterial = Tinted(null, new Color(0.42f, 0.42f, 0.45f));
            spikesRenderer.enabled = false;

            PlaceSwitch(new System.Random(seed));
            FinishSetup();
        }

        /// <summary>Walls the lever may go on (closing walls keep it off the moving ones).</summary>
        protected virtual bool SwitchWallAllowed(Vector3 normal)
        {
            return true;
        }

        /// <summary>A small iron lever at a random spot on a random wall, away from the corners and the doors.</summary>
        protected void PlaceSwitch(System.Random rng)
        {
            Vector3[] normals = { Room.AxisX, -Room.AxisX, Room.AxisZ, -Room.AxisZ };
            float[] reach = { Room.HalfX, Room.HalfX, Room.HalfZ, Room.HalfZ };
            float[] along = { Room.HalfZ, Room.HalfZ, Room.HalfX, Room.HalfX };
            for (int attempt = 0; attempt < 40; attempt++)
            {
                int w = rng.Next(4);
                if (!SwitchWallAllowed(normals[w]))
                    continue;
                Vector3 tangent = Vector3.Cross(Vector3.up, normals[w]);
                float s = ((float)rng.NextDouble() * 2f - 1f) * (along[w] - 0.7f);
                float height = 1f + 0.6f * (float)rng.NextDouble();
                Vector3 from = Room.Center + Vector3.up * height + normals[w] * (reach[w] - 0.6f) + tangent * s;
                RaycastHit h;
                if (!Physics.Raycast(from, normals[w], out h, 1.2f, GeometryMask, QueryTriggerInteraction.Ignore) ||
                    h.collider.GetComponentInParent<DaggerfallActionDoor>() != null)
                    continue;
                bool nearDoor = false;
                foreach (DaggerfallActionDoor d in Room.Doors)
                {
                    Renderer r = d.GetComponentInChildren<Renderer>();
                    if (r != null && Vector3.Distance(r.bounds.ClosestPoint(h.point), h.point) < 0.8f)
                        nearDoor = true;
                }
                if (nearDoor)
                    continue;
                SwitchPoint = h.point;
                switchBounds = new Bounds(h.point + h.normal * 0.06f, new Vector3(0.3f, 0.3f, 0.3f));
                hasSwitch = true;
                GameObject lever = new GameObject("CeilingSwitch");
                lever.layer = VisualLayer;
                lever.transform.SetParent(transform, false);
                lever.transform.position = h.point + h.normal * 0.02f;
                lever.transform.rotation = Quaternion.LookRotation(-h.normal, Vector3.up);
                GameObject plate = MakeVisual(PrimitiveType.Cube, "SwitchPlate", null, new Color(0.18f, 0.17f, 0.16f));
                plate.transform.SetParent(lever.transform, false);
                plate.transform.localScale = new Vector3(0.1f, 0.15f, 0.02f);
                GameObject stub = MakeVisual(PrimitiveType.Cube, "SwitchLever", null, new Color(0.55f, 0.45f, 0.25f));
                stub.transform.SetParent(lever.transform, false);
                stub.transform.localPosition = new Vector3(0f, 0.03f, -0.05f);
                stub.transform.localRotation = Quaternion.Euler(-30f, 0f, 0f);
                stub.transform.localScale = new Vector3(0.025f, 0.025f, 0.09f);
                BoxCollider box = lever.AddComponent<BoxCollider>();
                box.isTrigger = true;
                box.size = new Vector3(0.3f, 0.35f, 0.25f);
                lever.AddComponent<CeilingSwitch>().Owner = this;
                return;
            }
        }

        protected override void Update()
        {
            if (State == 1)
            {
                Move();
                return;
            }
            if (State != 0 || Time.time < nextPoll)
                return;
            nextPoll = Time.time + 0.2f;
            GameObject player = GameManager.Instance.PlayerObject;
            if (player != null && Room.Contains(player.transform.position, TriggerDepth))
                Spring();
        }

        /// <summary>The player walked in: doors slam shut and lock, spikes slide out, the ceiling starts down.</summary>
        public void Spring()
        {
            if (State != 0)
                return;
            State = 1;
            Fired++;
            foreach (DaggerfallActionDoor d in Room.Doors)
            {
                if (d == null)
                    continue;
                doorLocks[d] = d.CurrentLockValue;
                d.SetOpen(false, false, true);
                d.CurrentLockValue = LockValue;
                d.FailedSkillLevel = 0; // a fresh lock: DFU lets you try it
            }
            audioSource.PlayOneShot(SoundClips.ActivateDoorClose, 1f, 1f);
            audioSource.PlayOneShot(SoundClips.Parry1, 1f, 1f);
            nextHit.Clear();
            nextGrind = 0f;
            StartMoving();
        }

        /// <summary>Spikes out and the speed set: the ceiling reaches head height after CeilingSeconds.</summary>
        protected virtual void StartMoving()
        {
            DaggerfallUI.AddHUDText("The door slams shut behind you. Something grinds overhead...");
            spikesRenderer.enabled = true;
            float headTipsTop = Room.Center.y + HeadHeight + SpikeLength + SlabThickness / 2f;
            speed = Mathf.Max(0.05f, (top - headTipsTop) / Mathf.Max(1, DungeonTrapsMod.CeilingSeconds));
        }

        /// <summary>The player got out through a door: beaten (true).</summary>
        protected bool Escaped()
        {
            GameObject player = GameManager.Instance.PlayerObject;
            if (player != null && !Room.Contains(player.transform.position, -0.4f))
            {
                Beat("escape");
                return true;
            }
            return false;
        }

        protected virtual void Move()
        {
            float lowest = Room.Center.y + LowestTips + SpikeLength + SlabThickness / 2f;
            Vector3 p = slab.position;
            p.y = Mathf.Max(lowest, p.y - speed * Time.deltaTime);
            slab.position = p;
            if (Time.time >= nextGrind)
            {
                audioSource.PlayOneShot(SoundClips.ActivateGrind, 1f, 0.8f);
                nextGrind = Time.time + 1f;
            }
            if (Escaped())
                return;
            // Spikes below head height: blows for everyone under them, as often as an enemy's attacks.
            float tips = TipHeight;
            if (tips > HeadHeight)
                return;
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(FindLiving(
                Room.Center + Vector3.up * (tips / 2f), new Vector3(Room.HalfX - 0.1f, tips / 2f, Room.HalfZ - 0.1f), Room.Rotation)))
            {
                float due;
                if (nextHit.TryGetValue(e, out due) && Time.time < due)
                    continue;
                nextHit[e] = Time.time + HitInterval;
                Hurt(e, e.transform.position + Vector3.up * 0.8f);
            }
        }

        protected virtual string StopMessage { get { return "You pull the lever. The ceiling grinds to a halt."; } }
        protected virtual string ShotStopMessage { get { return "Your shot strikes the lever. The ceiling grinds to a halt."; } }
        Bounds switchBounds;
        bool hasSwitch;

        public override bool ShotTarget(out Bounds bounds)
        {
            bounds = switchBounds;
            return hasSwitch && State != 2;
        }

        /// <summary>An arrow, a spell or a thrown item knocks the lever: as if it were pulled.</summary>
        public override void Shot(bool byPlayer)
        {
            if (State == 2)
                return;
            bool moving = State == 1;
            audioSource.PlayOneShot(SoundClips.ActivateLockUnlock, 1f, 1f);
            Beat("shot");
            if (byPlayer)
                Say(moving ? ShotStopMessage : "Your shot knocks a small lever on the wall. Something clunks into place.");
        }

        /// <summary>The lever: stops the ceiling (or keeps it from ever coming down).</summary>
        public string PullSwitch(PlayerActivateModes mode)
        {
            if (mode == PlayerActivateModes.Info || mode == PlayerActivateModes.Talk)
                return Say("A small iron lever is set into the wall.");
            if (State == 2)
                return Say("The lever does not move any more.");
            audioSource.PlayOneShot(SoundClips.ActivateLockUnlock, 1f, 1f);
            Beat("switch");
            return Say(StopMessage);
        }

        string Say(string message)
        {
            LastInteraction = message;
            DaggerfallUI.AddHUDText(message);
            return message;
        }

        /// <summary>Stopped by the lever or an escape: the ceiling rises, the doors unlock, and that is the end of it.</summary>
        void Beat(string how)
        {
            bool wasDown = State == 1;
            State = 2;
            BeatenBy = how;
            foreach (KeyValuePair<DaggerfallActionDoor, int> kv in doorLocks)
                if (kv.Key != null)
                    kv.Key.CurrentLockValue = kv.Value;
            if (wasDown)
                StartCoroutine(Rise());
        }

        protected virtual IEnumerator Rise()
        {
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 1f);
            Vector3 from = slab.position;
            for (float t = 0f; t < 3f; t += Time.deltaTime)
            {
                slab.position = Vector3.Lerp(from, new Vector3(from.x, top, from.z), t / 3f);
                yield return null;
            }
            slab.position = new Vector3(from.x, top, from.z);
            spikesRenderer.enabled = false;
        }

        protected override IEnumerator Fire()
        {
            yield break; // sprung by the player walking in, not the plate logic
        }

        public override string Interact(PlayerActivateModes mode, int roll)
        {
            return null; // the lever is the way to stop it
        }

        /// <summary>Downward spikes in a grid under the slab, tips SpikeLength below it.</summary>
        protected static Mesh SpikeMesh(float halfX, float halfZ)
        {
            List<Vector3> v = new List<Vector3>();
            List<int> tris = new List<int>();
            int nx = Mathf.Max(1, Mathf.FloorToInt(halfX * 2f / Spacing)), nz = Mathf.Max(1, Mathf.FloorToInt(halfZ * 2f / Spacing));
            const float half = 0.07f;
            float y0 = -SlabThickness / 2f;
            for (int i = 0; i <= nx; i++)
            {
                for (int j = 0; j <= nz; j++)
                {
                    Vector3 c = new Vector3(-halfX + i * (halfX * 2f / nx), y0, -halfZ + j * (halfZ * 2f / nz));
                    Vector3 tip = c + Vector3.down * SpikeLength;
                    Vector3[] b =
                    {
                        c + new Vector3(-half, 0f, -half), c + new Vector3(half, 0f, -half),
                        c + new Vector3(half, 0f, half), c + new Vector3(-half, 0f, half),
                    };
                    for (int k = 0; k < 4; k++)
                    {
                        tris.Add(v.Count); tris.Add(v.Count + 1); tris.Add(v.Count + 2);
                        v.Add(b[k]); v.Add(tip); v.Add(b[(k + 1) % 4]);
                    }
                }
            }
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsCeilingSpikes";
            mesh.SetVertices(v);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }
    }

    /// <summary>
    /// Two opposite walls of a closed room, studded with spikes, slide toward each other once the player is inside
    /// (doors slam and lock as for the descending ceiling). They close in over CeilingSeconds, squeezing and hurting
    /// whoever is caught between them. The lever (on a wall that does not move) or getting out stops them. Only rooms
    /// whose moving walls have no door qualify.
    /// </summary>
    public class ClosingWallsTrap : CeilingTrap
    {
        const float MinGap = 0.6f, HurtGap = 1.1f;
        public Vector3 MoveAxis;
        float startD, d;
        readonly Transform[] slabs = new Transform[2];
        readonly Transform[] spikes = new Transform[2];

        public override TrapKind Kind { get { return TrapKind.ClosingWalls; } }
        /// <summary>Distance between the spike tips of the two walls.</summary>
        public float Gap { get { return 2f * (d - SpikeLength); } }

        public void SetupWalls(int seed, CeilingRoom room, Material wallMaterial, Vector3 axis, float halfAlong, float halfSide)
        {
            Init(seed);
            Room = room;
            MoveAxis = axis;
            transform.position = room.Center;
            transform.rotation = Quaternion.LookRotation(axis, Vector3.up);
            float h = room.Height - 0.04f;
            // Inner faces start a slab's thickness in from the real walls.
            startD = d = halfAlong - 0.02f - SlabThickness;
            for (int i = 0; i < 2; i++)
            {
                float sgn = i == 0 ? 1f : -1f;
                GameObject s = MakeVisual(PrimitiveType.Cube, "MovingWall", wallMaterial, new Color(0.85f, 0.83f, 0.8f));
                s.transform.rotation = Quaternion.LookRotation(axis, Vector3.up);
                s.transform.localScale = new Vector3(halfSide * 2f - 0.08f, h, SlabThickness);
                slabs[i] = s.transform;
                GameObject sp = new GameObject("WallSpikes");
                sp.layer = VisualLayer;
                sp.transform.SetParent(transform, false);
                // SpikeMesh lies in its x-z plane with the spikes along -y. Local up = outward (sgn * axis), so the
                // spikes point at the middle; local forward = up, so the grid's z runs up the slab and its x across.
                sp.transform.rotation = Quaternion.LookRotation(Vector3.up, sgn * axis);
                sp.AddComponent<MeshFilter>().sharedMesh = SpikeMesh(halfSide - 0.2f, h / 2f - 0.25f);
                MeshRenderer r = sp.AddComponent<MeshRenderer>();
                r.sharedMaterial = Tinted(null, new Color(0.42f, 0.42f, 0.45f));
                r.enabled = false;
                spikes[i] = sp.transform;
            }
            Place();
            PlaceSwitch(new System.Random(seed));
            FinishSetup();
        }

        /// <summary>Slabs and spikes at the current inner-face distance d from the middle.</summary>
        void Place()
        {
            Vector3 c = new Vector3(Room.Center.x, Room.Center.y + Room.Height / 2f, Room.Center.z);
            for (int i = 0; i < 2; i++)
            {
                float sgn = i == 0 ? 1f : -1f;
                slabs[i].position = c + sgn * MoveAxis * (d + SlabThickness / 2f);
                // SpikeMesh's bases sit SlabThickness / 2 below its origin: put them on the slab's inner face.
                spikes[i].position = c + sgn * MoveAxis * (d + SlabThickness / 2f);
            }
        }

        protected override bool SwitchWallAllowed(Vector3 normal)
        {
            return Mathf.Abs(Vector3.Dot(normal, MoveAxis)) < 0.5f;
        }

        protected override void StartMoving()
        {
            DaggerfallUI.AddHUDText("The door slams shut behind you. The walls begin to grind inward...");
            foreach (Transform t in spikes)
                t.GetComponent<MeshRenderer>().enabled = true;
            // The tips are HurtGap apart after CeilingSeconds.
            speed = Mathf.Max(0.05f, (startD - SpikeLength - HurtGap / 2f) / Mathf.Max(1, DungeonTrapsMod.CeilingSeconds));
        }

        protected override string StopMessage { get { return "You pull the lever. The walls grind to a halt."; } }
        protected override string ShotStopMessage { get { return "Your shot strikes the lever. The walls grind to a halt."; } }

        protected override void Move()
        {
            d = Mathf.Max(SpikeLength + MinGap / 2f, d - speed * Time.deltaTime);
            Place();
            if (Time.time >= nextGrind)
            {
                audioSource.PlayOneShot(SoundClips.ActivateGrind, 1f, 0.8f);
                nextGrind = Time.time + 1f;
            }
            if (Escaped())
                return;
            float reach = d - SpikeLength; // spike tips from the middle
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(FindLiving(
                Room.Center + Vector3.up * (Room.Height / 2f), new Vector3(Room.HalfX - 0.05f, Room.Height / 2f, Room.HalfZ - 0.05f), Room.Rotation)))
            {
                // Squeezed toward the middle with the walls (they have no collider of their own).
                CharacterController cc = e.GetComponent<CharacterController>();
                float radius = cc != null ? cc.radius : 0.3f;
                float a = Vector3.Dot(e.transform.position - Room.Center, MoveAxis);
                float limit = Mathf.Max(0f, reach - radius);
                if (Mathf.Abs(a) > limit && cc != null)
                {
                    cc.enabled = false;
                    e.transform.position -= MoveAxis * (a - Mathf.Sign(a) * limit);
                    cc.enabled = true;
                }
                if (Gap > HurtGap)
                    continue;
                float due;
                if (nextHit.TryGetValue(e, out due) && Time.time < due)
                    continue;
                nextHit[e] = Time.time + HitInterval;
                Hurt(e, e.transform.position + Vector3.up * 0.8f);
            }
        }

        protected override IEnumerator Rise()
        {
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 1f);
            float from = d;
            for (float t = 0f; t < 3f; t += Time.deltaTime)
            {
                d = Mathf.Lerp(from, startD, t / 3f);
                Place();
                yield return null;
            }
            d = startD;
            Place();
            foreach (Transform t in spikes)
                t.GetComponent<MeshRenderer>().enabled = false;
        }
    }

    /// <summary>The ceiling trap's lever: DFU calls Activate when the player activates it.</summary>
    public class CeilingSwitch : MonoBehaviour, IPlayerActivable
    {
        public CeilingTrap Owner;

        public void Activate(RaycastHit hit)
        {
            if (Owner != null && hit.distance <= PlayerActivate.DefaultActivationDistance)
                Owner.PullSwitch(GameManager.Instance.PlayerActivate.CurrentMode);
        }
    }
}
