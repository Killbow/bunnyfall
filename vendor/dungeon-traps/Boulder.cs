using System.Collections.Generic;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;

namespace DungeonTraps
{
    /// <summary>
    /// A boulder waiting at the top of a long corridor and a trip wire across the corridor further down. Touching the
    /// wire (anyone walking into it, or the player pulling it in grab mode) releases the boulder: it rolls down the
    /// corridor, shoving and hurting whoever is in its way, and shatters where it hits a wall or door. In steal mode the
    /// player may try to cut the wire (a Pickpocket roll; a fumble releases the boulder).
    /// </summary>
    public class BoulderTrap : Trap
    {
        const float R = BoulderRuns.Radius;
        const float WireHeight = 0.25f;
        const float Release = 0.6f;
        const float Accel = 2.5f, MaxSpeed = 8f, MinSpeed = 1.5f;
        /// <summary>Seconds between blows to whoever the boulder is shoving, like an enemy attacking again and again.</summary>
        const float HitInterval = 0.6f;

        // DFU's runtime compiler cannot load a field typed with one of the mod's own enums; store it as an int.
        int state;
        public BoulderState State { get { return (BoulderState)state; } private set { state = (int)value; } }
        public BoulderRun Run;
        /// <summary>Metres from the top of the corridor to the wire.</summary>
        public float WireDistance;
        public float Travelled;
        public float Speed;
        float halfWidth;
        float rollStart;
        float nextRumble;
        bool occupied, polled;
        float nextPoll;
        int seed;
        Material stone;
        Transform ball;
        DaggerfallAudioSource ballAudio;
        GameObject wire;
        readonly Dictionary<DaggerfallEntityBehaviour, float> nextHit = new Dictionary<DaggerfallEntityBehaviour, float>();

        public override TrapKind Kind { get { return TrapKind.Boulder; } }
        public Vector3 BallPosition { get { return ball != null ? ball.position : Run.PointAt(Travelled) + Vector3.up * R; } }
        public Vector3 WirePoint { get { return Run.PointAt(WireDistance); } }

        /// <summary>The wire a little past the middle of the corridor: whoever trips it is nearer the escape than the boulder.</summary>
        public static float WirePosition(BoulderRun run)
        {
            return Mathf.Clamp(run.CorridorLength * 0.55f, 7f, run.CorridorLength - 4f);
        }

        public void Setup(int seed, BoulderRun run, Material stoneMaterial)
        {
            Init(seed);
            this.seed = seed;
            Run = run;
            stone = stoneMaterial;
            WireDistance = WirePosition(run);
            transform.position = WirePoint;
            transform.rotation = Quaternion.LookRotation(run.Direction);

            GameObject b = new GameObject("Boulder");
            b.layer = VisualLayer;
            b.transform.SetParent(transform, false);
            b.transform.position = run.PointAt(0f) + Vector3.up * R;
            b.transform.rotation = Quaternion.Euler(seed % 360, (seed / 7) % 360, 0f);
            b.AddComponent<MeshFilter>().sharedMesh = RockMesh.Make(R, seed, 2);
            b.AddComponent<MeshRenderer>().sharedMaterial = Tinted(stone, new Color(0.72f, 0.68f, 0.62f));
            b.AddComponent<SphereCollider>().radius = R * 0.95f;
            b.AddComponent<Rigidbody>().isKinematic = true;
            ballAudio = b.AddComponent<DaggerfallAudioSource>();
            ball = b.transform;

            // The wire, ankle high, from wall to wall, with a peg at each end.
            Vector3 side = Vector3.Cross(Vector3.up, run.Direction);
            Vector3 at = WirePoint + Vector3.up * WireHeight;
            float left = WallDistance(at, -side), right = WallDistance(at, side);
            halfWidth = (left + right) / 2f;
            Vector3 middle = at + side * ((right - left) / 2f);
            wire = new GameObject("TripWire");
            wire.transform.SetParent(transform, false);
            wire.transform.position = middle;
            wire.transform.rotation = Quaternion.LookRotation(side);
            GameObject strand = MakeVisual(PrimitiveType.Cube, "Strand", null, new Color(0.78f, 0.72f, 0.55f));
            strand.transform.SetParent(wire.transform, false);
            TriggerRenderers.Add(strand.GetComponent<Renderer>());
            strand.transform.localScale = new Vector3(0.015f, 0.015f, left + right);
            foreach (float s in new float[] { -1f, 1f })
            {
                GameObject peg = MakeVisual(PrimitiveType.Cube, "Peg", null, new Color(0.12f, 0.1f, 0.08f));
                peg.transform.SetParent(wire.transform, false);
                peg.transform.localPosition = new Vector3(0f, 0f, s * ((left + right) / 2f - 0.03f));
                peg.transform.localScale = new Vector3(0.06f, 0.06f, 0.06f);
                TriggerRenderers.Add(peg.GetComponent<Renderer>());
            }
            // Something to click on: the player's activation ray hits triggers on this layer, the mod's raycasts do not.
            BoxCollider handle = wire.AddComponent<BoxCollider>();
            handle.isTrigger = true;
            handle.size = new Vector3(0.3f, 0.3f, left + right);
            wire.layer = VisualLayer;
            wire.AddComponent<TripWireHandle>().Owner = this;
            wireHandle = handle;
            wireBounds = BoxAlong(middle, side, left + right, 0.12f);
            FinishSetup();
        }

        BoxCollider wireHandle;
        Bounds wireBounds;

        public override bool ShotTarget(out Bounds bounds)
        {
            bounds = wireBounds;
            return State == BoulderState.Waiting && !Disarmed;
        }

        /// <summary>An arrow, a spell or a thrown item snaps the wire.</summary>
        public override void Shot(bool byPlayer)
        {
            if (State != BoulderState.Waiting || Disarmed)
                return;
            Reveal();
            if (byPlayer)
                DaggerfallUI.AddHUDText("Your shot snaps the trip wire. Something rumbles up the corridor...");
            Trigger();
        }
        public override string TriggerName { get { return "trip wire"; } }
        public override DaggerfallConnect.DFCareer.Skills DisarmSkill { get { return DaggerfallConnect.DFCareer.Skills.Pickpocket; } }

        protected override void ShowTrigger(bool visible)
        {
            base.ShowTrigger(visible);
            if (wireHandle != null)
                wireHandle.enabled = visible;
        }

        static float WallDistance(Vector3 from, Vector3 dir)
        {
            RaycastHit h;
            return Physics.Raycast(from, dir, out h, 3f, GeometryMask, QueryTriggerInteraction.Ignore) ? h.distance : 1.5f;
        }

        protected override void Update()
        {
            if (State == BoulderState.Rolling)
            {
                Roll();
                return;
            }
            if (State != BoulderState.Waiting || Time.time < nextPoll)
                return;
            nextPoll = Time.time + 0.1f;
            List<DaggerfallEntityBehaviour> on = FindLiving(transform.position + Vector3.up * 0.4f, new Vector3(halfWidth, 0.4f, 0.25f), transform.rotation);
            bool item = PhysicalItems.AnyIn(transform.position + Vector3.up * 0.4f, new Vector3(halfWidth, 0.4f, 0.25f), transform.rotation);
            bool now = on.Count > 0 || item;
            // As with plates, whoever already stands on the wire when it appears must step off first.
            if (now && !occupied && polled && (item || SetsOff(on)))
                Trigger();
            occupied = now;
            polled = true;
        }

        /// <summary>
        /// The player's activation of the wire: grab pulls it, steal tries to cut it (roll: d100), info and talk
        /// describe it. Returns the message shown, or null once the trap is spent.
        /// </summary>
        public override string Interact(PlayerActivateModes mode, int roll)
        {
            if (State != BoulderState.Waiting || !Detected)
                return null;
            string message;
            if (mode == PlayerActivateModes.Grab)
            {
                message = "You tug at the wire. Something rumbles up the corridor...";
                Trigger();
            }
            else if (mode == PlayerActivateModes.Steal)
            {
                PlayerEntity player = GameManager.Instance.PlayerEntity;
                int skill = player.Skills.GetLiveSkillValue(DFCareer.Skills.Pickpocket);
                player.TallySkill(DFCareer.Skills.Pickpocket, 1);
                DisarmResult result = TrapRules.Disarm(skill, roll);
                if (result == DisarmResult.Disarmed)
                {
                    message = "You carefully cut the trip wire.";
                    Disarm();
                }
                else if (result == DisarmResult.Triggered)
                {
                    message = "Your hand slips and the wire snaps!";
                    Trigger();
                }
                else
                {
                    message = "You cannot work the wire loose.";
                }
            }
            else
            {
                message = "A taut wire is stretched across the corridor, just above the floor.";
            }
            LastInteraction = message;
            DaggerfallUI.AddHUDText(message);
            return message;
        }

        public void Disarm()
        {
            if (State != BoulderState.Waiting)
                return;
            State = BoulderState.Disarmed;
            wire.SetActive(false);
            DisarmTrap();
        }

        /// <summary>Releases the boulder.</summary>
        public void Trigger()
        {
            if (State != BoulderState.Waiting)
                return;
            State = BoulderState.Rolling;
            Fired++;
            Reveal();
            wire.SetActive(false);
            nextHit.Clear();
            Travelled = 0f;
            Speed = 0f;
            rollStart = Time.time + Release;
            audioSource.PlayOneShot(SoundClips.ActivateLockUnlock, 1f, 1f);
            ballAudio.PlayOneShot(SoundClips.ActivateGrind, 1f, 1f);
            nextRumble = rollStart + 0.7f;
        }

        void Roll()
        {
            if (Time.time < rollStart)
                return;
            float slope = Run.PointAt(Travelled).y - Run.PointAt(Travelled + 1f).y; // drop per metre ahead
            Speed = Mathf.Clamp(Speed + (Accel + slope * 6f) * Time.deltaTime, MinSpeed, MaxSpeed);
            float step = Speed * Time.deltaTime;
            Travelled += step;
            if (Travelled >= Run.PathLength)
            {
                Travelled = Run.PathLength;
                ball.position = Run.PointAt(Travelled) + Vector3.up * R;
                Break();
                return;
            }
            Vector3 c = Run.PointAt(Travelled) + Vector3.up * R;
            ball.position = c;
            ball.Rotate(Vector3.Cross(Vector3.up, Run.Direction), step / R * Mathf.Rad2Deg, Space.World);
            if (Time.time >= nextRumble)
            {
                ballAudio.PlayOneShot(SoundClips.ActivateGrind, 1f, 0.9f);
                nextRumble = Time.time + 0.7f;
            }

            // Whoever is in front: hit at once and again every HitInterval while it shoves them, and shoved ahead of the ball.
            Vector3 side = Vector3.Cross(Vector3.up, Run.Direction);
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(c + Run.Direction * (R * 0.5f), new Vector3(R, R, R * 0.6f), transform.rotation)))
            {
                CharacterController cc = e.GetComponent<CharacterController>();
                if (cc == null)
                    continue;
                float due;
                if (!nextHit.TryGetValue(e, out due) || Time.time >= due)
                {
                    Hurt(e, e.transform.position + Run.Direction * -cc.radius);
                    nextHit[e] = Time.time + HitInterval;
                }
                if (e.Entity.CurrentHealth <= 0)
                    continue;
                Vector3 p = e.transform.position;
                float lateral = Vector3.Dot(p - c, side);
                float ahead = Mathf.Min(Travelled + R + cc.radius + 0.05f, Run.PathLength);
                Vector3 target = Run.PointAt(ahead) + side * lateral;
                target.y = Run.PointAt(ahead).y + cc.height / 2f + 0.05f;
                if (Vector3.Dot(target - p, Run.Direction) <= 0f)
                    continue;
                Vector3 offset = Vector3.up * Mathf.Max(0f, cc.height / 2f - cc.radius);
                if (Physics.CheckCapsule(target - offset, target + offset, cc.radius * 0.9f, GeometryMask, QueryTriggerInteraction.Ignore))
                    continue; // pinned against the end wall: the ball shatters right there
                cc.enabled = false;
                e.transform.position = target;
                cc.enabled = true;
            }
        }

        /// <summary>Chunks fly, dust bursts, a crash, and the camera shakes if the player is near.</summary>
        void Break()
        {
            State = BoulderState.Broken;
            Vector3 c = ball.position;
            Destroy(ball.gameObject);
            DaggerfallAudioSource sound = DaggerfallUI.Instance.DaggerfallAudioSource;
            sound.PlayClipAtPoint(SoundClips.StormLightningThunder, c, 1f);
            sound.PlayClipAtPoint(SoundClips.Hit5, c, 1f);
            Chunks = RockChunk.Burst(transform, c, Run.Direction, Speed, Tinted(stone, new Color(0.72f, 0.68f, 0.62f)), seed);
            DustPuffs = DustPuff.Burst(transform, c);
            DungeonTrapsMod.Instance.Shake(c);
        }

        /// <summary>Chunks and dust puffs from the last break (self-test).</summary>
        public int Chunks, DustPuffs;

        protected override System.Collections.IEnumerator Fire()
        {
            yield break; // released through Trigger, not the plate logic
        }
    }

    /// <summary>A trap's click target: DFU calls Activate when the player activates it.</summary>
    public class TrapHandle : MonoBehaviour, IPlayerActivable
    {
        public Trap Owner;

        public void Activate(RaycastHit hit)
        {
            if (Owner != null && hit.distance <= PlayerActivate.DefaultActivationDistance)
                Owner.Interact(GameManager.Instance.PlayerActivate.CurrentMode, Random.Range(1, 101));
        }
    }

    /// <summary>The trip wire's click target: DFU calls Activate when the player activates the wire.</summary>
    public class TripWireHandle : MonoBehaviour, IPlayerActivable
    {
        public BoulderTrap Owner;

        public void Activate(RaycastHit hit)
        {
            if (Owner != null && hit.distance <= PlayerActivate.DefaultActivationDistance)
                Owner.Interact(GameManager.Instance.PlayerActivate.CurrentMode, Random.Range(1, 101));
        }
    }

    /// <summary>Low-poly rocks: a subdivided icosahedron with every corner pushed in or out a little, flat shaded.</summary>
    public static class RockMesh
    {
        public static Mesh Make(float radius, int seed, int subdivisions)
        {
            System.Random rng = new System.Random(seed);
            float t = (1f + Mathf.Sqrt(5f)) / 2f;
            List<Vector3> v = new List<Vector3>
            {
                new Vector3(-1, t, 0), new Vector3(1, t, 0), new Vector3(-1, -t, 0), new Vector3(1, -t, 0),
                new Vector3(0, -1, t), new Vector3(0, 1, t), new Vector3(0, -1, -t), new Vector3(0, 1, -t),
                new Vector3(t, 0, -1), new Vector3(t, 0, 1), new Vector3(-t, 0, -1), new Vector3(-t, 0, 1),
            };
            List<int> f = new List<int> { 0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11, 1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
                                          3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9, 4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1 };
            for (int s = 0; s < subdivisions; s++)
            {
                Dictionary<long, int> mid = new Dictionary<long, int>();
                List<int> next = new List<int>();
                for (int i = 0; i < f.Count; i += 3)
                {
                    int a = Mid(f[i], f[i + 1], v, mid), b = Mid(f[i + 1], f[i + 2], v, mid), c = Mid(f[i + 2], f[i], v, mid);
                    next.AddRange(new int[] { f[i], a, c, f[i + 1], b, a, f[i + 2], c, b, a, b, c });
                }
                f = next;
            }
            for (int i = 0; i < v.Count; i++)
                v[i] = v[i].normalized * radius * (0.85f + 0.25f * (float)rng.NextDouble());
            // Separate corners per face: flat shading, and a box projection for the stone texture.
            List<Vector3> verts = new List<Vector3>();
            List<Vector2> uvs = new List<Vector2>();
            List<int> tris = new List<int>();
            for (int i = 0; i < f.Count; i += 3)
            {
                Vector3 a = v[f[i]], b = v[f[i + 1]], c = v[f[i + 2]];
                Vector3 n = Vector3.Cross(b - a, c - a);
                foreach (Vector3 p in new Vector3[] { a, b, c })
                {
                    tris.Add(verts.Count);
                    verts.Add(p);
                    Vector3 an = new Vector3(Mathf.Abs(n.x), Mathf.Abs(n.y), Mathf.Abs(n.z));
                    uvs.Add(an.x >= an.y && an.x >= an.z ? new Vector2(p.z, p.y) : an.y >= an.z ? new Vector2(p.x, p.z) : new Vector2(p.x, p.y));
                }
            }
            // Unity's front faces wind clockwise; the icosahedron above winds the other way.
            tris.Reverse();
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsRock";
            mesh.SetVertices(verts);
            mesh.SetUVs(0, uvs);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }

        static int Mid(int a, int b, List<Vector3> v, Dictionary<long, int> cache)
        {
            long key = a < b ? ((long)a << 32) | (uint)b : ((long)b << 32) | (uint)a;
            int i;
            if (cache.TryGetValue(key, out i))
                return i;
            v.Add(((v[a].normalized + v[b].normalized) / 2f).normalized);
            cache[key] = v.Count - 1;
            return v.Count - 1;
        }
    }

    /// <summary>A piece of rock (shattered boulder, rockfall): falls, bounces off the dungeon, never blocks anyone, then goes.</summary>
    public class RockChunk : MonoBehaviour
    {
        Vector3 velocity;
        Vector3 spinAxis;
        float spin;
        float radius;
        float age;
        float lifetime = 6f;
        bool resting;

        public static RockChunk Spawn(Transform parent, Vector3 position, Vector3 velocity, float radius, Material material, int seed, float lifetime)
        {
            GameObject go = new GameObject("RockChunk");
            go.layer = Trap.VisualLayer;
            go.transform.SetParent(parent, true);
            go.transform.position = position;
            go.transform.rotation = Random.rotation;
            go.AddComponent<MeshFilter>().sharedMesh = RockMesh.Make(radius, seed, 0);
            go.AddComponent<MeshRenderer>().sharedMaterial = material;
            RockChunk chunk = go.AddComponent<RockChunk>();
            chunk.radius = radius;
            chunk.velocity = velocity;
            chunk.lifetime = lifetime;
            chunk.spinAxis = Random.onUnitSphere;
            chunk.spin = 200f + 400f * Random.value;
            return chunk;
        }

        public static int Burst(Transform parent, Vector3 center, Vector3 direction, float speed, Material material, int seed)
        {
            System.Random rng = new System.Random(seed);
            const int count = 10;
            for (int i = 0; i < count; i++)
            {
                Vector3 random = new Vector3((float)rng.NextDouble() - 0.5f, (float)rng.NextDouble() - 0.5f, (float)rng.NextDouble() - 0.5f);
                // Back off the wall it hit, outwards and up.
                Vector3 velocity = -direction * speed * 0.3f + random * 5f + Vector3.up * (2f + 2f * (float)rng.NextDouble());
                Spawn(parent, center + random * BoulderRuns.Radius, velocity, 0.18f + 0.22f * (float)rng.NextDouble(), material, seed + i, 6f);
            }
            return count;
        }

        void Update()
        {
            age += Time.deltaTime;
            if (age > lifetime)
            {
                Destroy(gameObject);
                return;
            }
            if (age > lifetime - 1f)
                transform.localScale = Vector3.one * (lifetime - age);
            if (resting)
                return;
            velocity += Vector3.down * 9.81f * Time.deltaTime;
            Vector3 step = velocity * Time.deltaTime;
            RaycastHit hit;
            if (Physics.Raycast(transform.position, step.normalized, out hit, step.magnitude + radius, Trap.GeometryMask, QueryTriggerInteraction.Ignore))
            {
                transform.position = hit.point + hit.normal * radius;
                velocity = Vector3.Reflect(velocity, hit.normal) * 0.35f;
                spin *= 0.5f;
                if (velocity.magnitude < 0.6f && hit.normal.y > 0.6f)
                    resting = true;
            }
            else
            {
                transform.position += step;
            }
            transform.Rotate(spinAxis, spin * Time.deltaTime, Space.World);
        }
    }

    /// <summary>A soft puff (dust, gas) facing the camera: grows, drifts and fades (DFU's own Unlit/Transparent shader).</summary>
    public class DustPuff : MonoBehaviour
    {
        const int Frames = 6;
        public static readonly Color DustColor = new Color(0.52f, 0.47f, 0.4f);
        static readonly Dictionary<Color, Texture2D[]> framesByColor = new Dictionary<Color, Texture2D[]>();
        Texture2D[] frames;
        Material material;
        Vector3 drift;
        float startSize, endSize, age, life;

        /// <summary>A burst of dust where a boulder shattered.</summary>
        public static int Burst(Transform parent, Vector3 center)
        {
            return Spawn(parent, center, DustColor, 14, BoulderRuns.Radius, 0.6f, 2f, 1.4f, 1.2f, 0.7f);
        }

        /// <summary>count puffs around center (within spread metres), growing from about startSize to endSize; 0 if the shader is missing.</summary>
        public static int Spawn(Transform parent, Vector3 center, Color color, int count, float spread, float startSize, float endSize, float life, float drift, float opacity)
        {
            return Spawn(parent, center, color, count, spread, startSize, endSize, life, drift, opacity, Vector3.zero);
        }

        /// <summary>As above, every puff also carried along by push (metres per second, easing off with age): flame jets.</summary>
        public static int Spawn(Transform parent, Vector3 center, Color color, int count, float spread, float startSize, float endSize, float life, float drift, float opacity,
                                Vector3 push)
        {
            Shader shader = Shader.Find("Unlit/Transparent");
            if (shader == null)
                return 0; // shortcut: no puffs if the game lacks the shader; it is in DFU 1.1's build.
            Texture2D[] frames;
            if (!framesByColor.TryGetValue(color, out frames))
            {
                frames = MakeFrames(color, opacity);
                framesByColor[color] = frames;
            }
            for (int i = 0; i < count; i++)
            {
                GameObject go = GameObject.CreatePrimitive(PrimitiveType.Quad);
                go.name = "Puff";
                go.layer = Trap.VisualLayer;
                Destroy(go.GetComponent<Collider>());
                go.transform.SetParent(parent, true);
                go.transform.position = center + Random.insideUnitSphere * spread;
                DustPuff puff = go.AddComponent<DustPuff>();
                puff.frames = frames;
                puff.material = new Material(shader);
                puff.material.mainTexture = frames[0];
                go.GetComponent<MeshRenderer>().sharedMaterial = puff.material;
                puff.drift = Random.insideUnitSphere * drift + Vector3.up * 0.4f + push;
                puff.startSize = startSize * (0.8f + 0.4f * Random.value);
                puff.endSize = endSize * (0.8f + 0.4f * Random.value);
                puff.life = life * (0.8f + 0.4f * Random.value);
                go.transform.localScale = Vector3.one * puff.startSize;
            }
            return count;
        }

        static Texture2D[] MakeFrames(Color color, float opacity)
        {
            const int size = 32;
            Texture2D[] result = new Texture2D[Frames];
            for (int f = 0; f < Frames; f++)
            {
                Texture2D tex = new Texture2D(size, size, TextureFormat.RGBA32, false);
                tex.wrapMode = TextureWrapMode.Clamp;
                float strength = opacity * (1f - (float)f / Frames);
                for (int y = 0; y < size; y++)
                {
                    for (int x = 0; x < size; x++)
                    {
                        float dx = (x + 0.5f) / size * 2f - 1f, dy = (y + 0.5f) / size * 2f - 1f;
                        float a = Mathf.Clamp01(1f - Mathf.Sqrt(dx * dx + dy * dy));
                        tex.SetPixel(x, y, new Color(color.r, color.g, color.b, a * a * strength));
                    }
                }
                tex.Apply();
                result[f] = tex;
            }
            return result;
        }

        void Update()
        {
            age += Time.deltaTime;
            float t = age / life;
            if (t >= 1f)
            {
                Destroy(material);
                Destroy(gameObject);
                return;
            }
            transform.localScale = Vector3.one * Mathf.Lerp(startSize, endSize, t);
            transform.position += drift * (1f - t) * Time.deltaTime;
            Camera cam = GameManager.Instance.MainCamera;
            if (cam != null)
                transform.rotation = cam.transform.rotation;
            material.mainTexture = frames[Mathf.Min(Frames - 1, (int)(t * Frames))];
        }
    }
}
