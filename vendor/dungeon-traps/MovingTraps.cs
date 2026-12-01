using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game.Entity;

namespace DungeonTraps
{
    /// <summary>
    /// A pendulum blade hanging from the ceiling, swinging all the time (no plate). It hurts whoever it passes through,
    /// once per swing. Whoever already stands in its path when it appears (a monster on its marker) is spared until
    /// they leave the path.
    /// </summary>
    public class BladeTrap : Trap
    {
        public const float BladeRadius = 0.65f;
        /// <summary>The blade's hub above the floor at the bottom of the swing; its edge reaches down to 0.35 m.</summary>
        public const float HubHeight = 1.0f;
        const float MinAngle = 30f, MaxAngle = 55f;
        const QueryTriggerInteraction Ignore = QueryTriggerInteraction.Ignore;

        public Vector3 Pivot;
        public Vector3 SwingDirection;
        public float Amplitude;
        public float ArmLength;
        public float Period;
        float phase;
        float lastSign;
        float nextSweepCheck;
        bool sweepChecked;
        Transform swing;
        readonly HashSet<DaggerfallEntityBehaviour> spared = new HashSet<DaggerfallEntityBehaviour>();
        readonly Dictionary<DaggerfallEntityBehaviour, float> lastHit = new Dictionary<DaggerfallEntityBehaviour, float>();

        public override TrapKind Kind { get { return TrapKind.Blade; } }
        public override bool Hideable { get { return false; } }

        /// <summary>Rotation of the swinging part: local x along the swing, z the swing axis, y up at angle 0.</summary>
        public static Quaternion Pose(Vector3 direction, float angle)
        {
            return Quaternion.LookRotation(Vector3.Cross(direction, Vector3.up), Vector3.up) * Quaternion.Euler(0f, 0f, angle);
        }

        /// <summary>
        /// A ceiling high enough over the floor point and the widest clear swing (30-55 degrees) along one of the
        /// dungeon's axes; false if neither axis has room.
        /// </summary>
        public static bool FindSwing(Vector3 floor, Transform frame, out Vector3 pivot, out Vector3 direction, out float amplitude)
        {
            pivot = Vector3.zero;
            direction = Vector3.zero;
            amplitude = 0f;
            RaycastHit ceiling;
            if (!Physics.Raycast(floor + Vector3.up * 0.1f, Vector3.up, out ceiling, 8f, GeometryMask, Ignore))
                return false;
            float arm = ceiling.point.y - floor.y - HubHeight;
            if (arm < 1.2f)
                return false;
            pivot = ceiling.point;
            foreach (Vector3 d in new Vector3[] { frame.forward, frame.right })
            {
                float a = MaxAngle;
                while (a >= MinAngle && !SwingClear(pivot, arm, d, a))
                    a -= 5f;
                if (a >= MinAngle && a > amplitude)
                {
                    amplitude = a;
                    direction = d;
                }
            }
            return amplitude >= MinAngle;
        }

        static bool SwingClear(Vector3 pivot, float arm, Vector3 direction, float amplitude)
        {
            for (float a = -amplitude; a <= amplitude + 0.01f; a += 5f)
            {
                Quaternion r = Pose(direction, a);
                Vector3 blade = pivot + r * new Vector3(0f, -arm - BladeRadius / 2, 0f);
                if (Physics.CheckBox(blade, new Vector3(BladeRadius + 0.1f, BladeRadius / 2 + 0.05f, 0.1f), r, GeometryMask, Ignore))
                    return false;
                // shortcut: three points along the arm, not the whole bar; enough for DFU's box rooms, add more for beams.
                for (int k = 1; k <= 3; k++)
                    if (Physics.CheckSphere(pivot + r * new Vector3(0f, -arm * k / 4f, 0f), 0.08f, GeometryMask, Ignore))
                        return false;
            }
            return true;
        }

        public void Setup(int seed, Vector3 pivot, Vector3 direction, float amplitude)
        {
            Init(seed);
            Pivot = pivot;
            SwingDirection = direction.normalized;
            Amplitude = amplitude;
            ArmLength = pivot.y - transform.position.y - HubHeight;
            // A real pendulum's period, so long arms swing slower.
            Period = 2f * Mathf.PI * Mathf.Sqrt((ArmLength + BladeRadius / 2) / 9.81f);
            phase = (float)(new System.Random(seed).NextDouble() * 2 * System.Math.PI);
            Material metal = Tinted(null, new Color(0.45f, 0.45f, 0.48f));

            GameObject mount = MakeVisual(PrimitiveType.Cube, "Mount", null, new Color(0.15f, 0.15f, 0.15f));
            mount.transform.position = pivot - Vector3.up * 0.05f;
            mount.transform.localScale = new Vector3(0.3f, 0.1f, 0.3f);

            GameObject swingObject = new GameObject("Swing");
            swingObject.transform.SetParent(transform, false);
            swingObject.transform.position = pivot;
            swing = swingObject.transform;
            GameObject armObject = MakeVisual(PrimitiveType.Cube, "Arm", null, new Color(0.2f, 0.2f, 0.2f));
            armObject.transform.SetParent(swing, false);
            armObject.transform.localPosition = new Vector3(0f, -ArmLength / 2, 0f);
            armObject.transform.localScale = new Vector3(0.07f, ArmLength, 0.07f);
            GameObject blade = new GameObject("Blade");
            blade.layer = VisualLayer;
            blade.transform.SetParent(swing, false);
            blade.transform.localPosition = new Vector3(0f, -ArmLength, 0f);
            blade.AddComponent<MeshFilter>().sharedMesh = BladeMesh();
            blade.AddComponent<MeshRenderer>().sharedMaterial = metal;
            swing.rotation = Pose(SwingDirection, Angle());
            FinishSetup();
        }

        float Angle()
        {
            return Amplitude * Mathf.Sin(2f * Mathf.PI * Time.time / Period + phase);
        }

        protected override void Update()
        {
            float angle = Angle();
            Quaternion r = Pose(SwingDirection, angle);
            swing.rotation = r;
            float sign = Mathf.Sign(angle);
            if (lastSign != 0f && sign != lastSign)
                audioSource.PlayOneShot(SoundClips.SwingMediumPitch, 1f, 0.6f);
            lastSign = sign;

            if (Time.time >= nextSweepCheck)
                UpdateSpared();

            Vector3 center = Pivot + r * new Vector3(0f, -ArmLength - BladeRadius / 2, 0f);
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(center, new Vector3(BladeRadius, BladeRadius / 2, 0.12f), r)))
            {
                float t;
                if (spared.Contains(e) || (lastHit.TryGetValue(e, out t) && Time.time - t < Period / 2))
                    continue;
                lastHit[e] = Time.time;
                Fired++;
                Hurt(e, e.transform.position + Vector3.up * 0.3f);
                audioSource.PlayOneShot(SoundClips.Hit2, 1f, 1f);
            }
        }

        /// <summary>Spares whoever stands in the swing's path when the blade appears, until they have left it.</summary>
        void UpdateSpared()
        {
            nextSweepCheck = Time.time + 0.25f;
            float reach = (ArmLength + BladeRadius) * Mathf.Sin(Amplitude * Mathf.Deg2Rad) + BladeRadius;
            List<DaggerfallEntityBehaviour> inPath = FindLiving(transform.position + Vector3.up * HubHeight,
                new Vector3(reach, HubHeight, 0.4f), Pose(SwingDirection, 0f));
            if (!sweepChecked)
            {
                foreach (DaggerfallEntityBehaviour e in inPath)
                    spared.Add(e);
                sweepChecked = true;
                return;
            }
            spared.RemoveWhere(delegate (DaggerfallEntityBehaviour e) { return e == null || !inPath.Contains(e); });
        }

        protected override IEnumerator Fire()
        {
            yield break; // never set off: it swings all the time
        }

        /// <summary>A half-disc, flat side up at y = 0, curved edge down, both faces.</summary>
        static Mesh BladeMesh()
        {
            const int segments = 12;
            List<Vector3> v = new List<Vector3> { Vector3.zero };
            for (int i = 0; i <= segments; i++)
            {
                float t = Mathf.PI + Mathf.PI * i / segments;
                v.Add(new Vector3(Mathf.Cos(t) * BladeRadius, Mathf.Sin(t) * BladeRadius, 0f));
            }
            List<int> tris = new List<int>();
            for (int i = 1; i <= segments; i++)
            {
                tris.Add(0); tris.Add(i); tris.Add(i + 1);
                tris.Add(0); tris.Add(i + 1); tris.Add(i);
            }
            Mesh mesh = new Mesh();
            mesh.name = "DungeonTrapsBlade";
            mesh.SetVertices(v);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            return mesh;
        }
    }

    /// <summary>
    /// A plate that is the top of a hidden platform. Stepped on, it grinds, then shoots up on an extending pillar and
    /// flattens itself on the ceiling, crushing whoever rides it; survivors are squeezed off the side. Then it slowly
    /// sinks back, waiting while anyone is underneath.
    /// </summary>
    public class CrusherTrap : Trap
    {
        /// <summary>The crusher's platform is wider than the other traps' plates.</summary>
        public const float CrusherSize = 2.4f;
        const float Thickness = 0.2f;
        const float RiseSpeed = 9f;
        const float SinkSpeed = 0.6f;
        const float Rest = 0.03f;
        const QueryTriggerInteraction Ignore = QueryTriggerInteraction.Ignore;

        public float CeilingY;
        float floorY;
        Transform platform;
        Transform pillar;

        public override TrapKind Kind { get { return TrapKind.Crusher; } }
        public override float Size { get { return CrusherSize; } }

        /// <summary>Height of the platform's top above its resting place (0: down).</summary>
        public float Lift { get { return platform.position.y + Thickness / 2 - floorY - Rest; } }

        /// <summary>Level floor and a flat ceiling 2.2-5 m above it over the whole platform, and nothing in the column between.</summary>
        public static bool FindCeiling(Vector3 floor, out float ceilingY)
        {
            ceilingY = 0f;
            RaycastHit up;
            if (!Physics.Raycast(floor + Vector3.up * 0.1f, Vector3.up, out up, 5.2f, GeometryMask, Ignore))
                return false;
            float height = up.point.y - floor.y;
            if (height < 2.2f || height > 5f)
                return false;
            float r = CrusherSize / 2;
            foreach (Vector3 c in new Vector3[] { new Vector3(r, 0f, r), new Vector3(r, 0f, -r), new Vector3(-r, 0f, r), new Vector3(-r, 0f, -r) })
            {
                RaycastHit corner, under;
                if (!Physics.Raycast(floor + Vector3.up * 0.5f + c, Vector3.up, out corner, 5.2f, GeometryMask, Ignore) ||
                    Mathf.Abs(corner.point.y - up.point.y) > 0.1f ||
                    !Physics.Raycast(floor + Vector3.up * 0.5f + c, Vector3.down, out under, 1f, GeometryMask, Ignore) ||
                    Mathf.Abs(under.point.y - floor.y) > 0.1f)
                    return false;
            }
            if (Physics.CheckBox(floor + Vector3.up * (height / 2), new Vector3(r, height / 2 - 0.12f, r), Quaternion.identity, GeometryMask, Ignore))
                return false;
            ceilingY = up.point.y;
            return true;
        }

        public void Setup(int seed, Material floorMaterial, float ceilingY)
        {
            Init(seed);
            CeilingY = ceilingY;
            floorY = transform.position.y;
            platform = MakeVisual(PrimitiveType.Cube, "Platform", floorMaterial, new Color(0.62f, 0.6f, 0.56f), true).transform;
            platform.localScale = new Vector3(CrusherSize, Thickness, CrusherSize);
            pillar = MakeVisual(PrimitiveType.Cube, "Pillar", floorMaterial, new Color(0.45f, 0.43f, 0.4f), true).transform;
            SetTop(floorY + Rest);
            TriggerRenderers.Add(platform.GetComponent<Renderer>());
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(CrusherSize, 0.2f, CrusherSize));
            FinishSetup();
        }

        public override string Description { get { return "A wide flagstone, its edges a little too clean."; } }

        /// <summary>Platform top at this height; the pillar fills the space below it.</summary>
        void SetTop(float top)
        {
            platform.position = new Vector3(transform.position.x, top - Thickness / 2, transform.position.z);
            float pillarHeight = top - Thickness - floorY;
            bool raised = pillarHeight > 0.02f;
            pillar.gameObject.SetActive(raised);
            if (raised)
            {
                pillar.position = new Vector3(transform.position.x, floorY + pillarHeight / 2, transform.position.z);
                pillar.localScale = new Vector3(0.8f, pillarHeight, 0.8f);
            }
        }

        protected override IEnumerator Fire()
        {
            audioSource.PlayOneShot(SoundClips.ActivateGrind, 1f, 1f);
            yield return new WaitForSeconds(0.35f);
            float r = CrusherSize / 2;
            float top = floorY + Rest;
            List<DaggerfallEntityBehaviour> riders = new List<DaggerfallEntityBehaviour>(
                FindLiving(new Vector3(transform.position.x, top + 0.9f, transform.position.z), new Vector3(r, 0.9f, r)));
            float highest = CeilingY - 0.02f;
            while (top < highest)
            {
                top = Mathf.Min(highest, top + RiseSpeed * Time.deltaTime);
                SetTop(top);
                for (int i = riders.Count - 1; i >= 0; i--)
                {
                    DaggerfallEntityBehaviour rider = riders[i];
                    CharacterController cc = rider != null ? rider.GetComponent<CharacterController>() : null;
                    if (cc == null)
                    {
                        riders.RemoveAt(i);
                        continue;
                    }
                    float half = cc.height / 2;
                    Vector3 p = rider.transform.position;
                    if (top + 2 * half + 0.02f > CeilingY)
                    {
                        // Pressed against the ceiling.
                        Hurt(rider, p + Vector3.up * half * 0.5f);
                        audioSource.PlayOneShot(SoundClips.Hit5, 1f, 1f);
                        SqueezeOut(rider, cc);
                        riders.RemoveAt(i);
                    }
                    else
                    {
                        Place(rider.transform, cc, new Vector3(p.x, top + half + 0.02f, p.z));
                    }
                }
                yield return null;
            }
            audioSource.PlayOneShot(SoundClips.ActivateDoorClose, 1f, 1f);
            yield return new WaitForSeconds(0.8f);

            while (top > floorY + Rest)
            {
                float below = top - Thickness - floorY;
                if (below > 0.1f && FindLiving(new Vector3(transform.position.x, floorY + below / 2, transform.position.z),
                    new Vector3(r, below / 2 - 0.04f, r)).Count > 0)
                {
                    yield return null; // someone underneath: wait for them
                    continue;
                }
                top = Mathf.Max(floorY + Rest, top - SinkSpeed * Time.deltaTime);
                SetTop(top);
                yield return null;
            }
            yield return new WaitForSeconds(1.5f);
        }

        /// <summary>Moves a crushed survivor off the platform's edge, just under the ceiling, to fall from there.</summary>
        void SqueezeOut(DaggerfallEntityBehaviour rider, CharacterController cc)
        {
            float half = cc.height / 2;
            float y = Mathf.Min(rider.transform.position.y, CeilingY - half - 0.05f);
            Vector3[] dirs = { transform.forward, transform.right, -transform.forward, -transform.right };
            Vector3 target = Vector3.zero;
            bool found = false;
            foreach (Vector3 d in dirs)
            {
                Vector3 t = new Vector3(transform.position.x, y, transform.position.z) + d * (CrusherSize / 2 + cc.radius + 0.25f);
                Vector3 offset = Vector3.up * Mathf.Max(0f, half - cc.radius);
                if (!Physics.CheckCapsule(t - offset, t + offset, cc.radius, GeometryMask, Ignore))
                {
                    target = t;
                    found = true;
                    break;
                }
            }
            if (!found)
                target = new Vector3(transform.position.x, y, transform.position.z) + dirs[0] * (CrusherSize / 2 + cc.radius + 0.25f);
            Place(rider.transform, cc, target);
        }

        static void Place(Transform t, CharacterController cc, Vector3 position)
        {
            cc.enabled = false;
            t.position = position;
            cc.enabled = true;
        }
    }
}
