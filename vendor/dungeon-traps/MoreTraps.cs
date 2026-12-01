using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;

namespace DungeonTraps
{
    /// <summary>
    /// Iron jaws lying open on the floor. Stepping in snaps them shut: a bite to the leg and held fast for a few seconds
    /// (no moving or attacking). Once only: the jaws stay shut.
    /// </summary>
    public class BearTrap : Trap
    {
        public const float HoldSeconds = 3f;
        const float JawLength = 0.62f, JawWidth = 0.2f;
        Transform[] jaws;

        public override TrapKind Kind { get { return TrapKind.BearTrap; } }
        public override float Size { get { return 0.75f; } }
        public override string TriggerName { get { return "bear trap"; } }
        public override string Description { get { return Disarmed ? "A bear trap, its jaws shut." : "Toothed iron jaws lie open on the floor, half hidden in the grime."; } }
        public bool Shut;

        public void Setup(int seed)
        {
            Init(seed);
            Material iron = Tinted(null, new Color(0.22f, 0.21f, 0.2f));
            if (iron.HasProperty("_Metallic"))
                iron.SetFloat("_Metallic", 0.6f);
            GameObject pan = MakeVisual(PrimitiveType.Cylinder, "Pan", iron, new Color(0.22f, 0.21f, 0.2f));
            pan.transform.localPosition = new Vector3(0f, 0.012f, 0f);
            pan.transform.localScale = new Vector3(0.16f, 0.01f, 0.16f);
            TriggerRenderers.Add(pan.GetComponent<Renderer>());
            jaws = new Transform[2];
            for (int side = 0; side < 2; side++)
            {
                float s = side == 0 ? 1f : -1f;
                // Each jaw hinges on the pan's middle line and lies flat, open outward.
                GameObject hinge = new GameObject("JawHinge");
                hinge.layer = VisualLayer;
                hinge.transform.SetParent(transform, false);
                hinge.transform.localPosition = new Vector3(0f, 0.02f, 0f);
                GameObject bar = MakeVisual(PrimitiveType.Cube, "Jaw", iron, new Color(0.24f, 0.23f, 0.22f));
                bar.transform.SetParent(hinge.transform, false);
                bar.transform.localPosition = new Vector3(0f, 0f, s * JawWidth);
                bar.transform.localScale = new Vector3(JawLength, 0.025f, 0.035f);
                TriggerRenderers.Add(bar.GetComponent<Renderer>());
                for (int i = 0; i < 6; i++)
                {
                    GameObject tooth = MakeVisual(PrimitiveType.Cube, "Tooth", iron, new Color(0.3f, 0.29f, 0.27f));
                    tooth.transform.SetParent(hinge.transform, false);
                    tooth.transform.localPosition = new Vector3(-JawLength / 2f + 0.06f + i * (JawLength - 0.12f) / 5f, 0.045f, s * JawWidth);
                    tooth.transform.localRotation = Quaternion.Euler(0f, 45f, 0f);
                    tooth.transform.localScale = new Vector3(0.025f, 0.07f, 0.025f);
                    TriggerRenderers.Add(tooth.GetComponent<Renderer>());
                }
                jaws[side] = hinge.transform;
            }
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(Size, 0.2f, Size));
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            audioSource.PlayOneShot(SoundClips.Parry1, 1f, 1.2f);
            for (float t = 0f; t < 0.08f; t += Time.deltaTime)
            {
                SetJaws(t / 0.08f);
                yield return null;
            }
            SetJaws(1f);
            Shut = true;
            audioSource.PlayOneShot(SoundClips.Hit2, 1f, 1f);
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(transform.position + Vector3.up * 0.4f, new Vector3(Size / 2f, 0.4f, Size / 2f))))
            {
                Hurt(e, e.transform.position);
                Hold(e, HoldSeconds);
                if (e == GameManager.Instance.PlayerEntityBehaviour && Harms(e))
                    DaggerfallUI.AddHUDText("The jaws of a bear trap clamp onto your leg!");
            }
            DisarmTrap(); // the jaws stay shut
        }

        /// <summary>0 open flat, 1 shut (each jaw turned up 80 degrees toward the middle).</summary>
        void SetJaws(float shut)
        {
            jaws[0].localRotation = Quaternion.Euler(-80f * shut, 0f, 0f);
            jaws[1].localRotation = Quaternion.Euler(80f * shut, 0f, 0f);
        }
    }

    /// <summary>A small hole in a nearby wall spits a poisoned dart across the plate: little damage, but poison.</summary>
    public class DartTrap : ArrowTrap
    {
        static readonly Poisons[] Venoms = { Poisons.Arsenic, Poisons.Moonseed, Poisons.Drothweed, Poisons.Nux_Vomica };
        /// <summary>Self-test only: skip the poison's saving throw.</summary>
        public static bool TestNoSave;
        public int Venom;

        public override TrapKind Kind { get { return TrapKind.Dart; } }
        public override string Description { get { return "A flagstone sits a little loose in the floor. A tiny hole is bored into a nearby wall."; } }

        public void SetupDart(int seed, Material floorMaterial, Vector3 wallPoint, Vector3 direction)
        {
            Setup(seed, floorMaterial, wallPoint, direction);
            Venom = new System.Random(seed).Next(Venoms.Length);
            Transform slot = transform.Find("ArrowSlot");
            if (slot != null)
                slot.localScale = new Vector3(0.06f, 0.06f, 0.03f);
        }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(0.1f);
            audioSource.PlayClipAtPoint(SoundClips.ArrowShoot, Launch, 0.6f);
            TrapArrow.Shoot(this, Launch, Direction, 0.45f);
            yield return new WaitForSeconds(1.5f);
        }

        public override void OnArrowHit(DaggerfallEntityBehaviour target)
        {
            if (Poison(target, Venoms[Venom], TestNoSave))
            {
                Poisoned++;
                LastHit = target.name + " poisoned";
            }
        }
    }

    /// <summary>
    /// A plate wired to a hidden bell: it rings through the halls and every hostile monster within earshot (40 m)
    /// comes to see what stepped there. No harm done by itself.
    /// </summary>
    public class AlarmTrap : Trap
    {
        public const float Radius = 40f;
        /// <summary>Monsters called by the last ring (self-test).</summary>
        public int Alerted;

        public override TrapKind Kind { get { return TrapKind.Alarm; } }
        public override string TriggerName { get { return "alarm plate"; } }
        public override string Description { get { return "A flagstone sits a little loose in the floor. A thin chain runs from it into a crack in the wall."; } }

        public void Setup(int seed, Material floorMaterial)
        {
            SetupPlate(seed, floorMaterial);
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            audioSource.PlayOneShot(SoundClips.Bells, 1f, 1f);
            GameObject player = GameManager.Instance.PlayerObject;
            if (player != null && Vector3.Distance(player.transform.position, transform.position) < Radius)
                DaggerfallUI.AddHUDText("A bell clangs somewhere in the dark...");
            Alerted = Alert(transform.position, Radius);
            Hits++;
            LastHit = Alerted + " alerted";
            yield return new WaitForSeconds(4f);
        }

        /// <summary>Hostile monsters within radius (not followers) head for the point, as if they had heard the player there.</summary>
        public static int Alert(Vector3 point, float radius)
        {
            DaggerfallEntityBehaviour player = GameManager.Instance.PlayerEntityBehaviour;
            int n = 0;
            foreach (EnemySenses senses in FindObjectsOfType<EnemySenses>())
            {
                EnemyMotor motor = senses.GetComponent<EnemyMotor>();
                DaggerfallEntityBehaviour e = senses.GetComponent<DaggerfallEntityBehaviour>();
                if (motor == null || e == null || e.Entity == null || e.Entity.CurrentHealth <= 0 || !motor.IsHostile ||
                    IsFollower(e) || Vector3.Distance(e.transform.position, point) > radius)
                    continue;
                // As DFU does for a monster hit from afar (EnemyMotor.MakeEnemyHostileToAttacker): it goes to look there.
                if (senses.Target == null || !senses.TargetInSight)
                {
                    senses.Target = player;
                    senses.SecondaryTarget = player;
                    senses.LastKnownTargetPos = point;
                    senses.OldLastKnownTargetPos = point;
                    senses.PredictedTargetPos = point;
                }
                motor.GiveUpTimer = 200;
                n++;
            }
            return n;
        }
    }

    /// <summary>
    /// A trip wire low across the floor under a high ceiling. Touch it and a weighted net drops from above onto
    /// everyone under it, holding them a few seconds. Once only: the net stays on the floor.
    /// </summary>
    public class NetTrap : Trap
    {
        public const float HoldSeconds = 4f, NetSize = 2.6f;
        const int Cells = 24;
        /// <summary>Dome round a caught head: flat top out to TopRadius, down to the floor by SkirtRadius (metres).</summary>
        const float TopRadius = 0.45f, SkirtRadius = 1.05f, SettleSpeed = 3f;
        public float CeilingY;
        public bool Dropped;
        /// <summary>Height of the net's highest point above the floor (self-test: a dome over whoever it caught).</summary>
        public float Peak;
        Transform net;
        Mesh mesh;
        Vector3[] verts;
        float fallHeight;
        readonly List<DaggerfallEntityBehaviour> caught = new List<DaggerfallEntityBehaviour>();
        static Texture2D netTexture;

        Bounds wireBounds;

        public override TrapKind Kind { get { return TrapKind.Net; } }

        public override bool ShotTarget(out Bounds bounds)
        {
            bounds = wireBounds;
            return !Dropped && !Disarmed;
        }

        /// <summary>An arrow, a spell or a thrown item snaps the wire: the net drops.</summary>
        public override void Shot(bool byPlayer)
        {
            if (Dropped || Disarmed || Busy)
                return;
            if (byPlayer)
                DaggerfallUI.AddHUDText("Your shot snaps a trip wire. Something drops from above!");
            FireNow();
        }
        public override string TriggerName { get { return "trip wire"; } }
        public override string Description { get { return Dropped ? "A heavy net lies tangled on the floor." : "A thin wire is stretched low across the floor. High above, something bundled hangs in the dark."; } }
        public override DFCareer.Skills DisarmSkill { get { return DFCareer.Skills.Pickpocket; } }

        public void Setup(int seed, float ceilingY)
        {
            Init(seed);
            CeilingY = ceilingY;
            bool alongX = new System.Random(seed).Next(2) == 0;
            wireBounds = BoxAlong(transform.position + Vector3.up * 0.15f, alongX ? transform.right : transform.forward, PlateSize, 0.12f);
            GameObject wire = MakeVisual(PrimitiveType.Cube, "Wire", null, new Color(0.6f, 0.58f, 0.5f));
            wire.transform.localPosition = new Vector3(0f, 0.15f, 0f);
            wire.transform.localScale = alongX ? new Vector3(PlateSize, 0.01f, 0.01f) : new Vector3(0.01f, 0.01f, PlateSize);
            TriggerRenderers.Add(wire.GetComponent<Renderer>());
            Shader shader = Shader.Find("Unlit/Transparent");
            GameObject go = new GameObject("Net");
            go.layer = VisualLayer;
            go.transform.SetParent(transform, false);
            go.transform.localPosition = new Vector3(0f, 0.04f, 0f); // lies on the floor; the falling is in the vertices
            mesh = NetMesh(out verts);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            Material m = shader != null ? new Material(shader) : Tinted(null, new Color(0.35f, 0.28f, 0.18f));
            m.mainTexture = NetTexture();
            go.AddComponent<MeshRenderer>().sharedMaterial = m;
            net = go.transform;
            fallHeight = CeilingY - 0.05f - net.position.y;
            Shape(fallHeight, false);
            net.gameObject.SetActive(false); // bundled up out of sight until it drops
            AddHandle(new Vector3(0f, 0.15f, 0f), new Vector3(Size, 0.3f, Size));
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            if (Dropped)
                yield break;
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 1f);
            net.gameObject.SetActive(true);
            // Falls flat; whoever is under it stops the middle at their head while the rest drops on round them.
            float v = 0f, y = fallHeight;
            while (y > 0f)
            {
                v += 9.81f * Time.deltaTime;
                y = Mathf.Max(0f, y - v * Time.deltaTime);
                caught.Clear();
                foreach (DaggerfallEntityBehaviour e in FindLiving(transform.position + Vector3.up, new Vector3(NetSize / 2f, 1f, NetSize / 2f)))
                    if (Harms(e))
                        caught.Add(e);
                Shape(y, false);
                yield return null;
            }
            Dropped = true;
            audioSource.PlayOneShot(SoundClips.Hit1, 1f, 0.6f);
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(transform.position + Vector3.up, new Vector3(NetSize / 2f, 1f, NetSize / 2f))))
            {
                if (!Harms(e))
                    continue;
                Hold(e, HoldSeconds);
                Hits++;
                LastHit = e.name + " netted";
                if (e == GameManager.Instance.PlayerEntityBehaviour)
                    DaggerfallUI.AddHUDText("A heavy net drops over you!");
            }
            DisarmTrap(); // the net is down
        }

        protected override void Update()
        {
            base.Update();
            if (!Dropped)
                return;
            // Lying on the floor: draped over whoever it caught while they stay under it; flat again once they are gone.
            caught.RemoveAll(delegate (DaggerfallEntityBehaviour e)
            {
                if (e == null || e.Entity == null || e.Entity.CurrentHealth <= 0)
                    return true;
                Vector3 local = net.InverseTransformPoint(e.transform.position);
                return Mathf.Max(Mathf.Abs(local.x), Mathf.Abs(local.z)) > NetSize / 2f + 0.3f;
            });
            Shape(0f, true);
        }

        /// <summary>
        /// Every vertex at the fall height or on the dome over a caught head, whichever is higher; settle: ease toward
        /// that (the net sinking flat when someone gets out) instead of snapping.
        /// </summary>
        void Shape(float fall, bool settle)
        {
            float peak = 0f, step = SettleSpeed * Time.deltaTime;
            for (int i = 0; i < verts.Length; i++)
            {
                float target = fall;
                foreach (DaggerfallEntityBehaviour e in caught)
                    if (e != null)
                        target = Mathf.Max(target, Dome(verts[i], e));
                verts[i].y = settle ? Mathf.MoveTowards(verts[i].y, target, step) : target;
                peak = Mathf.Max(peak, verts[i].y);
            }
            Peak = peak;
            mesh.vertices = verts;
            mesh.RecalculateBounds();
        }

        /// <summary>Height of the net over this point when it rests on someone: a rounded top at their head, steep sides, flat on the floor.</summary>
        float Dome(Vector3 vertex, DaggerfallEntityBehaviour e)
        {
            CharacterController cc = e.GetComponent<CharacterController>();
            Vector3 local = net.InverseTransformPoint(e.transform.position);
            float head = Mathf.Clamp(local.y + (cc != null ? cc.height / 2f : 0.9f) + 0.05f, 0.4f, 2.2f);
            float r = new Vector2(vertex.x - local.x, vertex.z - local.z).magnitude;
            if (r <= TopRadius)
                return head * (1f - 0.12f * (r / TopRadius) * (r / TopRadius));
            float t = Mathf.Clamp01((r - TopRadius) / (SkirtRadius - TopRadius));
            return head * 0.88f * (1f - t * t * (3f - 2f * t));
        }

        /// <summary>A flat grid NetSize across, both faces drawn (the dome is seen from every side).</summary>
        static Mesh NetMesh(out Vector3[] vertices)
        {
            int n = Cells + 1;
            vertices = new Vector3[n * n];
            Vector2[] uv = new Vector2[n * n];
            for (int z = 0; z < n; z++)
                for (int x = 0; x < n; x++)
                {
                    vertices[z * n + x] = new Vector3((x / (float)Cells - 0.5f) * NetSize, 0f, (z / (float)Cells - 0.5f) * NetSize);
                    uv[z * n + x] = new Vector2(x / (float)Cells, z / (float)Cells);
                }
            List<int> tris = new List<int>();
            for (int z = 0; z < Cells; z++)
                for (int x = 0; x < Cells; x++)
                {
                    int a = z * n + x, b = a + 1, c = a + n, d = c + 1;
                    tris.Add(a); tris.Add(c); tris.Add(b);
                    tris.Add(b); tris.Add(c); tris.Add(d);
                    tris.Add(a); tris.Add(b); tris.Add(c);
                    tris.Add(b); tris.Add(d); tris.Add(c);
                }
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsNet";
            mesh.vertices = vertices;
            mesh.uv = uv;
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.MarkDynamic();
            return mesh;
        }

        static Texture2D NetTexture()
        {
            if (netTexture != null)
                return netTexture;
            const int size = 128, cell = 16;
            netTexture = new Texture2D(size, size, TextureFormat.RGBA32, false);
            netTexture.wrapMode = TextureWrapMode.Clamp;
            Color rope = new Color(0.36f, 0.28f, 0.17f, 1f), clear = new Color(0f, 0f, 0f, 0f);
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    // Diagonal mesh, a thicker cord round the edge.
                    bool line = (x + y) % cell < 2 || (x - y + size) % cell < 2 || x < 3 || y < 3 || x > size - 4 || y > size - 4;
                    netTexture.SetPixel(x, y, line ? rope : clear);
                }
            netTexture.Apply();
            return netTexture;
        }
    }

    /// <summary>A soot-blackened nozzle in a nearby wall: the plate sends a jet of flame across it for a moment.</summary>
    public class FlameJetTrap : Trap
    {
        public const float JetSeconds = 1.3f, JetHeight = 1.0f, HitInterval = 0.5f, MaxReach = 4.5f;
        public Vector3 Nozzle, Direction;
        public float Length;
        static readonly Color FlameColor = new Color(1f, 0.55f, 0.15f), CoreColor = new Color(1f, 0.85f, 0.4f);

        public override TrapKind Kind { get { return TrapKind.FlameJet; } }
        public override string Description { get { return "A flagstone sits a little loose in the floor. The wall beside it is scorched black around an iron nozzle."; } }

        /// <summary>wallPoint: the wall at JetHeight; direction: from the wall across the plate.</summary>
        public void Setup(int seed, Material floorMaterial, Vector3 wallPoint, Vector3 direction)
        {
            SetupPlate(seed, floorMaterial);
            Direction = direction.normalized;
            Nozzle = wallPoint + Direction * 0.1f;
            Vector3 flat = transform.position - wallPoint;
            flat.y = 0f;
            Length = flat.magnitude + PlateSize;
            GameObject soot = MakeVisual(PrimitiveType.Quad, "Soot", null, new Color(0.05f, 0.04f, 0.04f));
            soot.transform.position = wallPoint + Direction * 0.01f;
            soot.transform.rotation = Quaternion.LookRotation(-Direction);
            soot.transform.localScale = new Vector3(0.6f, 0.5f, 1f);
            GameObject nozzle = MakeVisual(PrimitiveType.Cylinder, "Nozzle", null, new Color(0.2f, 0.19f, 0.18f));
            nozzle.transform.position = wallPoint + Direction * 0.06f;
            nozzle.transform.rotation = Quaternion.LookRotation(Direction) * Quaternion.Euler(90f, 0f, 0f);
            nozzle.transform.localScale = new Vector3(0.12f, 0.06f, 0.12f);
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(0.2f);
            audioSource.PlayClipAtPoint(SoundClips.SpellImpactFire, Nozzle, 1f);
            audioSource.PlayOneShot(SoundClips.Burning, 1f, 1f);
            Light glow = new GameObject("FlameLight").AddComponent<Light>();
            glow.transform.SetParent(transform, false);
            glow.transform.position = Nozzle + Direction * (Length / 2f);
            glow.type = LightType.Point;
            glow.color = FlameColor;
            glow.range = Length + 3f;
            Dictionary<DaggerfallEntityBehaviour, float> nextHit = new Dictionary<DaggerfallEntityBehaviour, float>();
            float nextPuff = 0f;
            Quaternion along = Quaternion.LookRotation(Direction);
            for (float t = 0f; t < JetSeconds; t += Time.deltaTime)
            {
                glow.intensity = 2.5f + Random.Range(-0.6f, 0.6f);
                if (t >= nextPuff)
                {
                    nextPuff = t + 0.05f;
                    // Fast puffs along the jet; their drift carries them out to its end in about their life.
                    DustPuff.Spawn(transform, Nozzle, FlameColor, 3, 0.1f, 0.25f, 1.1f, 0.45f, 0.4f, 0.9f, Direction * (Length / 0.45f * 1.6f));
                    DustPuff.Spawn(transform, Nozzle, CoreColor, 1, 0.05f, 0.15f, 0.6f, 0.3f, 0.2f, 1f, Direction * (Length / 0.3f));
                }
                foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                    FindLiving(Nozzle + Direction * (Length / 2f), new Vector3(0.6f, 0.7f, Length / 2f), along)))
                {
                    float due;
                    if (nextHit.TryGetValue(e, out due) && Time.time < due)
                        continue;
                    nextHit[e] = Time.time + HitInterval;
                    Burn(e, e.transform.position + Vector3.up * 0.5f);
                }
                yield return null;
            }
            Destroy(glow.gameObject);
            yield return new WaitForSeconds(1.5f);
        }
    }

    /// <summary>Three spears thrust out of holes in a nearby wall across the plate, then draw back.</summary>
    public class SpearWallTrap : Trap
    {
        public const float MinReach = 1f, MaxReach = 2.6f;
        public Vector3 WallPoint, Direction;
        public float Reach;
        /// <summary>Times the spears were fully out (self-test).</summary>
        public int Thrusts;
        Transform spears;
        static readonly Vector2[] Holes = { new Vector2(-0.45f, 1.25f), new Vector2(0f, 0.85f), new Vector2(0.45f, 1.2f) };

        public override TrapKind Kind { get { return TrapKind.SpearWall; } }
        public override string Description { get { return "A flagstone sits a little loose in the floor. Three dark holes are bored into the wall beside it."; } }

        public void Setup(int seed, Material floorMaterial, Vector3 wallPoint, Vector3 direction)
        {
            SetupPlate(seed, floorMaterial);
            Direction = direction.normalized;
            WallPoint = new Vector3(wallPoint.x, transform.position.y, wallPoint.z);
            Vector3 flat = transform.position - WallPoint;
            flat.y = 0f;
            Reach = flat.magnitude + PlateSize / 2f;
            Vector3 side = Vector3.Cross(Vector3.up, Direction);
            GameObject holder = new GameObject("Spears");
            holder.layer = VisualLayer;
            holder.transform.SetParent(transform, false);
            holder.transform.position = WallPoint;
            holder.transform.rotation = Quaternion.LookRotation(Direction);
            spears = holder.transform;
            foreach (Vector2 h in Holes)
            {
                Vector3 at = WallPoint + side * h.x + Vector3.up * h.y;
                GameObject hole = MakeVisual(PrimitiveType.Quad, "SpearHole", null, new Color(0.02f, 0.02f, 0.02f));
                hole.transform.position = at + Direction * 0.01f;
                hole.transform.rotation = Quaternion.LookRotation(-Direction);
                hole.transform.localScale = Vector3.one * 0.1f;
                // Built fully out (tips Reach from the wall), then the bundle is drawn back into the wall.
                GameObject shaft = MakeVisual(PrimitiveType.Cylinder, "Shaft", null, new Color(0.38f, 0.27f, 0.15f));
                shaft.transform.SetParent(spears, true);
                shaft.transform.position = at + Direction * (Reach / 2f - 0.1f);
                shaft.transform.rotation = Quaternion.LookRotation(Direction) * Quaternion.Euler(90f, 0f, 0f);
                shaft.transform.localScale = new Vector3(0.08f, Reach / 2f, 0.08f);
                GameObject tip = MakeVisual(PrimitiveType.Cube, "Tip", null, new Color(0.45f, 0.45f, 0.48f));
                tip.transform.SetParent(spears, true);
                tip.transform.position = at + Direction * (Reach - 0.05f);
                tip.transform.rotation = Quaternion.LookRotation(Direction) * Quaternion.Euler(0f, 0f, 45f);
                tip.transform.localScale = new Vector3(0.12f, 0.12f, 0.32f);
            }
            spears.position = WallPoint - Direction * (Reach + 0.1f);
            ShowSpears(false);
            FinishSetup();
        }

        void ShowSpears(bool show)
        {
            foreach (Renderer r in spears.GetComponentsInChildren<Renderer>())
                r.enabled = show;
        }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(0.25f);
            Vector3 home = WallPoint - Direction * (Reach + 0.1f);
            ShowSpears(true);
            audioSource.PlayOneShot(SoundClips.SwingHighPitch, 1f, 1f);
            for (float t = 0f; t < 0.12f; t += Time.deltaTime)
            {
                spears.position = Vector3.Lerp(home, WallPoint, t / 0.12f);
                yield return null;
            }
            spears.position = WallPoint;
            Thrusts++;
            Vector3 mid = WallPoint + Direction * (Reach / 2f) + Vector3.up * 1.05f;
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(mid, new Vector3(0.65f, 0.45f, Reach / 2f), Quaternion.LookRotation(Direction))))
                Hurt(e, e.transform.position + Vector3.up * 0.4f);
            yield return new WaitForSeconds(0.8f);
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 0.7f);
            for (float t = 0f; t < 0.6f; t += Time.deltaTime)
            {
                spears.position = Vector3.Lerp(WallPoint, home, t / 0.6f);
                yield return null;
            }
            spears.position = home;
            ShowSpears(false);
            yield return new WaitForSeconds(1.5f);
        }
    }

    /// <summary>
    /// A door rigged to go off when it opens: a poisoned dart from the frame, a puff of gas or a gout of flame at
    /// whoever opened it. A fine wire on the door gives it away; disarm it in steal mode (Lockpicking). Once only.
    /// </summary>
    public class TrappedDoor : Trap
    {
        public static readonly string[] OutcomeNames = { "dart", "gas", "fire" };
        const float GlintDuration = 0.2f;
        static Material glintMaterial;
        readonly MeshRenderer[] glints = new MeshRenderer[2];
        System.Random rng;
        float nextGlint, glintUntil;
        /// <summary>Index into OutcomeNames (an int: DFU cannot load fields of the mod's own enums).</summary>
        public int Outcome;
        public DaggerfallActionDoor Door;
        public Vector3 DoorCenter;
        float doorTop;
        int gas;
        bool wasClosed;
        float nextDoorPoll;

        public override TrapKind Kind { get { return TrapKind.TrappedDoor; } }
        public override string TriggerName { get { return "door trap"; } }
        public override string Description { get { return "A hair-thin wire runs from the edge of this door into the frame."; } }

        public void Setup(int seed, DaggerfallActionDoor door)
        {
            Init(seed);
            rng = new System.Random(seed);
            Door = door;
            Outcome = rng.Next(OutcomeNames.Length);
            gas = rng.Next(GasVentTrap.Gases.Length);
            Renderer r = door.GetComponentInChildren<Renderer>();
            Bounds b = r != null ? r.bounds : new Bounds(door.transform.position, Vector3.one);
            DoorCenter = b.center;
            doorTop = b.max.y;
            RaycastHit floor;
            transform.position = Physics.Raycast(DoorCenter, Vector3.down, out floor, 4f, GeometryMask, QueryTriggerInteraction.Ignore)
                ? floor.point : new Vector3(DoorCenter.x, b.min.y, DoorCenter.z);
            transform.rotation = Quaternion.identity;
            // The wire and its intermittent reflection sit on each face of the closed door.
            bool thinX = b.size.x < b.size.z;
            for (int s = -1; s <= 1; s += 2)
            {
                GameObject wire = MakeVisual(PrimitiveType.Cube, "DoorWire", null, new Color(0.75f, 0.72f, 0.6f));
                Vector3 off = thinX ? new Vector3(s * (b.extents.x + 0.02f), 0f, 0f) : new Vector3(0f, 0f, s * (b.extents.z + 0.02f));
                wire.transform.position = DoorCenter + off + Vector3.down * 0.1f;
                wire.transform.localScale = thinX ? new Vector3(0.01f, 0.01f, b.size.z * 0.8f) : new Vector3(b.size.x * 0.8f, 0.01f, 0.01f);
                TriggerRenderers.Add(wire.GetComponent<Renderer>());
                glints[(s + 1) / 2] = MakeGlint(wire.transform.position, off.normalized);
            }
            // Click target over the closed door, only while the wire is noticed (DFU opens the door otherwise).
            AddHandle(DoorCenter - transform.position, thinX ? new Vector3(b.size.x + 0.2f, b.size.y, b.size.z) : new Vector3(b.size.x, b.size.y, b.size.z + 0.2f));
            wasClosed = door.IsClosed;
            ScheduleGlint();
            FinishSetup();
        }

        MeshRenderer MakeGlint(Vector3 position, Vector3 outward)
        {
            if (glintMaterial == null)
            {
                Shader shader = Shader.Find("Unlit/Transparent");
                if (shader == null)
                    return null; // shortcut: no glint if the game omits this shader, as with dust and gas.

                const int size = 32;
                Texture2D texture = new Texture2D(size, size, TextureFormat.RGBA32, false);
                texture.wrapMode = TextureWrapMode.Clamp;
                for (int y = 0; y < size; y++)
                {
                    for (int x = 0; x < size; x++)
                    {
                        float dx = Mathf.Abs((x + 0.5f) * 2f / size - 1f);
                        float dy = Mathf.Abs((y + 0.5f) * 2f / size - 1f);
                        float ray = Mathf.Max(1f - dx - 6f * dy, 1f - dy - 6f * dx);
                        float core = 1f - 3f * Mathf.Sqrt(dx * dx + dy * dy);
                        texture.SetPixel(x, y, new Color(1f, 0.97f, 0.88f, Mathf.Clamp01(Mathf.Max(ray, core))));
                    }
                }
                texture.Apply(false, true);
                glintMaterial = new Material(shader);
                glintMaterial.mainTexture = texture;
            }

            GameObject quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            quad.name = "DoorWireGlint";
            quad.layer = VisualLayer;
            Destroy(quad.GetComponent<Collider>());
            quad.transform.SetParent(transform, false);
            quad.transform.position = position + outward * 0.008f;
            quad.transform.rotation = Quaternion.LookRotation(-outward);
            quad.transform.localScale = Vector3.one * 0.14f;
            MeshRenderer renderer = quad.GetComponent<MeshRenderer>();
            renderer.sharedMaterial = glintMaterial;
            renderer.enabled = false;
            return renderer;
        }

        void ScheduleGlint()
        {
            nextGlint = Time.time + 4f + (float)rng.NextDouble() * 4f;
        }

        void SetGlint(bool visible)
        {
            glintUntil = visible ? Time.time + GlintDuration : 0f;
            foreach (MeshRenderer glint in glints)
                if (glint != null)
                    glint.enabled = visible;
        }

        protected override void OnDisarmed()
        {
            SetGlint(false);
            ShowTrigger(false);
        }

        /// <summary>Grab on the noticed wire opens the door as usual (and springs the trap); steal disarms; info describes.</summary>
        public override string Interact(PlayerActivateModes mode, int roll)
        {
            if (mode == PlayerActivateModes.Grab && !Disarmed && Door != null)
            {
                Door.ToggleDoor(true);
                return null;
            }
            return base.Interact(mode, roll);
        }

        protected override void Update()
        {
            if (Disarmed)
                return;
            bool closed = Door != null && Door.IsClosed;
            if (glintUntil > 0f && (!closed || Busy || Time.time >= glintUntil))
                SetGlint(false);
            if (closed && !Busy && glints[0] != null && Time.time >= nextGlint)
            {
                SetGlint(true);
                ScheduleGlint();
            }
            if (Door == null || Time.time < nextDoorPoll)
                return;
            nextDoorPoll = Time.time + 0.1f;
            if (wasClosed && !closed && !Busy && SetsOff(FindLiving(DoorCenter, new Vector3(1.8f, 1.2f, 1.8f), Quaternion.identity)))
                FireNow();
            wasClosed = closed;
        }

        protected override IEnumerator Fire()
        {
            SetGlint(false);
            DaggerfallEntityBehaviour victim = Victim();
            if (Outcome == 0)
            {
                Vector3 from = new Vector3(DoorCenter.x, doorTop - 0.1f, DoorCenter.z);
                Vector3 aim = victim != null ? victim.transform.position + Vector3.up * 0.3f : DoorCenter + Vector3.down;
                // Start on the opener's side of the doorway so the dart does not hit the door itself.
                Vector3 toward = aim - from;
                from += new Vector3(toward.x, 0f, toward.z).normalized * 0.5f;
                audioSource.PlayClipAtPoint(SoundClips.ArrowShoot, from, 0.6f);
                TrapArrow.Shoot(this, from, (aim - from).normalized, 0.45f);
            }
            else if (Outcome == 1)
            {
                audioSource.PlayOneShot(SoundClips.SpellImpactPoison, 1f, 1f);
                yield return StartCoroutine(GasCloud(victim != null ? victim.transform.position : transform.position, gas));
            }
            else
            {
                audioSource.PlayOneShot(SoundClips.SpellImpactFire, 1f, 1f);
                Vector3 at = victim != null ? victim.transform.position : DoorCenter;
                DustPuff.Spawn(transform, at, new Color(1f, 0.55f, 0.15f), 14, 1f, 0.5f, 1.6f, 0.8f, 1.2f, 0.9f);
                foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                    FindLiving(at, new Vector3(1.6f, 1.2f, 1.6f), Quaternion.identity)))
                    Burn(e, e.transform.position + Vector3.up * 0.5f);
            }
            yield return new WaitForSeconds(1f);
            DisarmTrap(); // one shot
        }

        /// <summary>Whoever stands nearest the door, the player first if close.</summary>
        DaggerfallEntityBehaviour Victim()
        {
            DaggerfallEntityBehaviour best = null;
            float bestDistance = float.MaxValue;
            foreach (DaggerfallEntityBehaviour e in FindLiving(DoorCenter, new Vector3(2.5f, 1.2f, 2.5f), Quaternion.identity))
            {
                float d = Vector3.Distance(e.transform.position, DoorCenter) - (e == GameManager.Instance.PlayerEntityBehaviour ? 1f : 0f);
                if (d < bestDistance)
                {
                    bestDistance = d;
                    best = e;
                }
            }
            return best;
        }

        public override void OnArrowHit(DaggerfallEntityBehaviour target)
        {
            if (Poison(target, Poisons.Arsenic, DartTrap.TestNoSave))
                Poisoned++;
        }
    }
}
