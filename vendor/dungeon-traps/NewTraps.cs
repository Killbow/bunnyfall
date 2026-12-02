using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Save;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Formulas;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.MagicAndEffects;
using Random = UnityEngine.Random;

namespace DungeonTraps
{
    /// <summary>A plate under a cracked ceiling: rocks rain down on the spot a moment after it clicks. Once only.</summary>
    public class RockfallTrap : Trap
    {
        const float Area = 1.3f;
        public float CeilingY;
        public bool Spent;
        public int Rocks;
        int seed;
        Material stone;

        public override TrapKind Kind { get { return TrapKind.Rockfall; } }
        public override string Description { get { return "A flagstone sits loose in the floor. Cracks run across the ceiling above it."; } }

        /// <summary>A ceiling 2.4-7 m up over the whole spot, for rocks to fall from.</summary>
        public static bool FindCeiling(Vector3 floor, out float ceilingY)
        {
            ceilingY = 0f;
            RaycastHit up;
            if (!Physics.Raycast(floor + Vector3.up * 0.1f, Vector3.up, out up, 7f, GeometryMask, QueryTriggerInteraction.Ignore))
                return false;
            float h = up.point.y - floor.y;
            if (h < 2.4f)
                return false;
            foreach (Vector3 c in new Vector3[] { new Vector3(Area, 0f, 0f), new Vector3(-Area, 0f, 0f), new Vector3(0f, 0f, Area), new Vector3(0f, 0f, -Area) })
                if (!Physics.Raycast(floor + Vector3.up * 0.5f + c, Vector3.up, 7f, GeometryMask, QueryTriggerInteraction.Ignore))
                    return false;
            ceilingY = up.point.y;
            return true;
        }

        public void Setup(int seed, Material floorMaterial, float ceilingY, Material stoneMaterial)
        {
            SetupPlate(seed, floorMaterial);
            this.seed = seed;
            CeilingY = ceilingY;
            stone = Tinted(stoneMaterial, new Color(0.7f, 0.66f, 0.6f));
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            if (Spent)
                yield break;
            Vector3 floor = transform.position;
            Vector3 top = new Vector3(floor.x, CeilingY - 0.15f, floor.z);
            audioSource.PlayOneShot(SoundClips.ActivateGrind, 1f, 1f);
            DustPuff.Spawn(transform, top, DustPuff.DustColor, 6, 1f, 0.4f, 1.2f, 1.2f, 0.3f, 0.5f);
            yield return new WaitForSeconds(0.6f);
            System.Random rng = new System.Random(seed + Fired);
            Rocks = 12;
            for (int i = 0; i < Rocks; i++)
            {
                Vector3 offset = new Vector3((float)rng.NextDouble() * 2f - 1f, 0f, (float)rng.NextDouble() * 2f - 1f) * Area;
                Vector3 velocity = new Vector3((float)rng.NextDouble() - 0.5f, -1f, (float)rng.NextDouble() - 0.5f);
                RockChunk.Spawn(transform, top - Vector3.up * 0.3f + offset, velocity, 0.15f + 0.25f * (float)rng.NextDouble(), stone, seed + i, 25f);
            }
            // The rocks reach head height in about this long.
            yield return new WaitForSeconds(Mathf.Sqrt(2f * Mathf.Max(0.3f, CeilingY - floor.y - 1.8f) / 9.81f));
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(FindLiving(floor + Vector3.up, new Vector3(Area, 1f, Area))))
                Hurt(e, e.transform.position + Vector3.up * 0.8f);
            yield return new WaitForSeconds(0.25f);
            DaggerfallUI.Instance.DaggerfallAudioSource.PlayClipAtPoint(SoundClips.Hit5, floor, 1f);
            audioSource.PlayOneShot(SoundClips.ActivateDoorClose, 1f, 1f);
            DustPuff.Spawn(transform, floor + Vector3.up * 0.4f, DustPuff.DustColor, 12, Area, 0.6f, 2.2f, 1.6f, 1f, 0.6f);
            DungeonTrapsMod.Instance.Shake(floor);
            Spent = true;
            DisarmTrap(); // one ceiling, one fall
        }
    }

    /// <summary>
    /// A heavy log hung from the ceiling on two chains, pulled back against it. The plate releases it: it swings down
    /// through the spot and back, knocking whoever it meets aside, then is winched up again.
    /// </summary>
    public class LogTrap : Trap
    {
        const float Raised = 70f, LogRadius = 0.28f, HubHeight = 1f, Damping = 0.35f;
        const QueryTriggerInteraction Ignore = QueryTriggerInteraction.Ignore;
        public Vector3 Pivot, SwingDirection;
        public float ArmLength, LogLength, Angle;
        /// <summary>0 raised, 1 swinging, 2 winched back.</summary>
        public int Phase;
        Transform swing;
        readonly Dictionary<DaggerfallEntityBehaviour, float> nextHit = new Dictionary<DaggerfallEntityBehaviour, float>();

        public override TrapKind Kind { get { return TrapKind.Log; } }
        public override string Description { get { return "A flagstone sits loose in the floor. Above, a heavy log hangs on chains, pulled back to the ceiling."; } }

        /// <summary>A ceiling 2.3-5 m up and room for a log across the passage to swing 70 degrees each way along one of the dungeon's axes.</summary>
        public static bool FindSwing(Vector3 floor, Transform frame, out Vector3 pivot, out Vector3 direction, out float arm, out float length)
        {
            pivot = direction = Vector3.zero;
            arm = length = 0f;
            RaycastHit ceiling;
            if (!Physics.Raycast(floor + Vector3.up * 0.1f, Vector3.up, out ceiling, 6f, GeometryMask, Ignore))
                return false;
            arm = ceiling.point.y - floor.y - HubHeight;
            if (arm < 1.3f || arm > 4f)
                return false;
            foreach (Vector3 d in new Vector3[] { frame.forward, frame.right })
            {
                Vector3 across = Vector3.Cross(d, Vector3.up);
                RaycastHit h;
                Vector3 hub = floor + Vector3.up * HubHeight;
                float left = Physics.Raycast(hub, -across, out h, 3f, GeometryMask, Ignore) ? h.distance : 3f;
                float right = Physics.Raycast(hub, across, out h, 3f, GeometryMask, Ignore) ? h.distance : 3f;
                float len = Mathf.Min(2.4f, left + right - 0.4f);
                if (len < 1.2f)
                    continue;
                Vector3 p = ceiling.point + across * ((right - left) / 2f);
                if (Clear(p, arm, d, len))
                {
                    pivot = p;
                    direction = d;
                    length = len;
                    return true;
                }
            }
            return false;
        }

        static bool Clear(Vector3 pivot, float arm, Vector3 d, float length)
        {
            Vector3 across = Vector3.Cross(d, Vector3.up);
            for (float a = -Raised; a <= Raised + 0.01f; a += 10f)
            {
                Quaternion r = BladeTrap.Pose(d, a);
                if (Physics.CheckBox(pivot + r * new Vector3(0f, -arm, 0f), new Vector3(LogRadius + 0.05f, LogRadius + 0.05f, length / 2f), r, GeometryMask, Ignore))
                    return false;
                foreach (float s in new float[] { -0.35f, 0.35f })
                    if (Physics.CheckSphere(pivot + r * new Vector3(0f, -arm / 2f, 0f) + across * (s * length), 0.05f, GeometryMask, Ignore))
                        return false;
            }
            return true;
        }

        public void Setup(int seed, Material floorMaterial, Vector3 pivot, Vector3 direction, float arm, float length)
        {
            SetupPlate(seed, floorMaterial);
            Pivot = pivot;
            SwingDirection = direction.normalized;
            ArmLength = arm;
            LogLength = length;
            Angle = -Raised;

            GameObject mount = MakeVisual(PrimitiveType.Cube, "Beam", null, new Color(0.15f, 0.13f, 0.1f));
            mount.transform.position = pivot - Vector3.up * 0.05f;
            mount.transform.rotation = BladeTrap.Pose(SwingDirection, 0f);
            mount.transform.localScale = new Vector3(0.12f, 0.1f, length);
            GameObject swingObject = new GameObject("Swing");
            swingObject.transform.SetParent(transform, false);
            swingObject.transform.position = pivot;
            swing = swingObject.transform;
            foreach (float s in new float[] { -0.35f, 0.35f })
            {
                GameObject chain = MakeVisual(PrimitiveType.Cube, "Chain", null, new Color(0.25f, 0.25f, 0.27f));
                chain.transform.SetParent(swing, false);
                chain.transform.localPosition = new Vector3(0f, -arm / 2f, s * length);
                chain.transform.localScale = new Vector3(0.04f, arm, 0.04f);
            }
            GameObject log = MakeVisual(PrimitiveType.Cylinder, "Log", null, new Color(0.38f, 0.25f, 0.14f));
            log.transform.SetParent(swing, false);
            log.transform.localPosition = new Vector3(0f, -arm, 0f);
            log.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            log.transform.localScale = new Vector3(LogRadius * 2f, length / 2f, LogRadius * 2f);
            swing.rotation = BladeTrap.Pose(SwingDirection, Angle);
            FinishSetup();
        }

        Vector3 LogCenter(float angle)
        {
            return Pivot + BladeTrap.Pose(SwingDirection, angle) * new Vector3(0f, -ArmLength, 0f);
        }

        protected override IEnumerator Fire()
        {
            yield return new WaitForSeconds(0.2f);
            Phase = 1;
            nextHit.Clear();
            audioSource.PlayOneShot(SoundClips.SwingLowPitch, 1f, 1f);
            float w = 0f;
            for (float t = 0f; t < 5f; t += Time.deltaTime)
            {
                Vector3 before = LogCenter(Angle);
                w += (-(9.81f / ArmLength) * Mathf.Sin(Angle * Mathf.Deg2Rad) * Mathf.Rad2Deg - Damping * w) * Time.deltaTime;
                Angle += w * Time.deltaTime;
                Quaternion r = BladeTrap.Pose(SwingDirection, Angle);
                swing.rotation = r;
                Vector3 center = LogCenter(Angle);
                Vector3 motion = center - before;
                motion.y = 0f;
                if (Mathf.Abs(Angle) < 35f && motion.sqrMagnitude > 0f)
                {
                    foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                        FindLiving(center, new Vector3(LogRadius + 0.25f, LogRadius + 0.5f, LogLength / 2f), r)))
                    {
                        float due;
                        if (nextHit.TryGetValue(e, out due) && Time.time < due)
                            continue;
                        nextHit[e] = Time.time + 1f;
                        Hurt(e, e.transform.position + Vector3.up * 0.5f);
                        audioSource.PlayOneShot(SoundClips.Hit5, 1f, 1f);
                        KnockBack(e, motion.normalized * 1.6f);
                    }
                }
                yield return null;
            }
            // Winched back up to the ceiling.
            Phase = 2;
            audioSource.PlayOneShot(SoundClips.ActivateRatchet, 1f, 0.8f);
            float from = Angle;
            for (float t = 0f; t < 3f; t += Time.deltaTime)
            {
                Angle = Mathf.Lerp(from, -Raised, t / 3f);
                swing.rotation = BladeTrap.Pose(SwingDirection, Angle);
                yield return null;
            }
            Angle = -Raised;
            swing.rotation = BladeTrap.Pose(SwingDirection, Angle);
            Phase = 0;
            yield return new WaitForSeconds(1f);
        }

        static void KnockBack(DaggerfallEntityBehaviour e, Vector3 push)
        {
            CharacterController cc = e.GetComponent<CharacterController>();
            if (cc == null || e.Entity.CurrentHealth <= 0)
                return;
            Vector3 target = e.transform.position + push;
            Vector3 offset = Vector3.up * Mathf.Max(0f, cc.height / 2f - cc.radius);
            if (Physics.CheckCapsule(target - offset, target + offset, cc.radius * 0.9f, GeometryMask, Ignore))
                return;
            cc.enabled = false;
            e.transform.position = target;
            cc.enabled = true;
        }
    }

    /// <summary>
    /// A faint glyph traced into the floor. Stepping on it casts one of Daggerfall's own spells on whoever stands there
    /// (fire, frost, shock or paralysis), so resistances, Spell Absorption and the player's level work as for any spell.
    /// </summary>
    public class GlyphTrap : Trap
    {
        public static readonly string[] ElementNames = { "fire", "frost", "shock", "paralysis", "silence", "curse", "blindness", "teleport" };
        /// <summary>Spells 4-7 can be switched off one by one (Glyphs section); 0-3 are the original four.</summary>
        public const int FirstOptional = 4;
        public const int Blindness = 6, Teleport = 7;
        static readonly string[][] SpellNames =
        {
            new string[] { "Fireball", "Fire Storm", "God's Fire" },
            new string[] { "Ice Bolt", "Ice Storm", "Frostbite" },
            new string[] { "Shock", "Lightning", "Wildfire" },
            new string[] { "Paralysis", "Hold Humanoid" },
            new string[] { "Silence", "Far Silence" },
            new string[] { "Strength Leech", "Magicka Leech", "Spell Drain" },
            new string[0], // blindness: the mod's own (Daggerfall has no such spell)
            new string[0], // teleport: the mod's own, within the dungeon
        };
        static readonly Color[] Colors = { new Color(1f, 0.45f, 0.15f), new Color(0.5f, 0.8f, 1f), new Color(0.8f, 0.6f, 1f), new Color(0.4f, 1f, 0.5f),
                                           new Color(0.85f, 0.85f, 0.9f), new Color(0.75f, 0.2f, 0.25f), new Color(0.35f, 0.3f, 0.45f), new Color(0.3f, 0.6f, 1f) };
        static readonly SoundClips[] Sounds = { SoundClips.SpellImpactFire, SoundClips.SpellImpactCold, SoundClips.SpellImpactShock, SoundClips.SpellImpactMagic,
                                                SoundClips.SpellImpactMagic, SoundClips.SpellImpactPoison, SoundClips.SpellImpactMagic, SoundClips.SpellImpactShock };
        public const float BlindSeconds = 8f;
        static Dictionary<int, EffectBundleSettings> spells;
        /// <summary>The classic spells found for each element (self-test, console).</summary>
        public static string FoundSpells = "";
        static Texture2D[][] textures;

        /// <summary>Index into ElementNames (an int: DFU cannot load fields of the mod's own enums).</summary>
        public int Spell;
        Material material;

        public override TrapKind Kind { get { return TrapKind.Glyph; } }
        public override string TriggerName { get { return "glowing glyph"; } }
        public override string Description { get { return "Faint runes are traced into the floor in a circle, glimmering with " + ElementNames[Spell] + " magic."; } }
        public override DFCareer.Skills DisarmSkill { get { return DFCareer.Skills.Mysticism; } }

        public void Setup(int seed)
        {
            Init(seed);
            List<int> allowed = new List<int>();
            for (int k = 0; k < ElementNames.Length; k++)
                if (k < FirstOptional || DungeonTrapsMod.GlyphSpells[k - FirstOptional])
                    allowed.Add(k);
            Spell = allowed[new System.Random(seed).Next(allowed.Count)];
            LookUpSpells();
            Shader shader = Shader.Find("Unlit/Transparent");
            GameObject glyph = GameObject.CreatePrimitive(PrimitiveType.Quad);
            glyph.name = "Glyph";
            glyph.layer = VisualLayer;
            Destroy(glyph.GetComponent<Collider>());
            glyph.transform.SetParent(transform, false);
            glyph.transform.localPosition = new Vector3(0f, 0.006f, 0f);
            glyph.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            glyph.transform.localScale = Vector3.one * PlateSize;
            material = shader != null ? new Material(shader) : Tinted(null, Colors[Spell]);
            material.mainTexture = Texture(Spell, 0);
            Renderer r = glyph.GetComponent<Renderer>();
            r.sharedMaterial = material;
            TriggerRenderers.Add(r);
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(Size, 0.2f, Size));
            FinishSetup();
        }

        protected override void OnDisarmed()
        {
            material.mainTexture = Texture(Spell, 2);
        }

        /// <summary>Showcase only: which spell this glyph casts.</summary>
        public void SetSpell(int spell)
        {
            Spell = spell;
            material.mainTexture = Texture(Spell, 0);
        }

        protected override IEnumerator Fire()
        {
            material.mainTexture = Texture(Spell, 1);
            audioSource.PlayOneShot(Sounds[Spell], 1f, 1f);
            DustPuff.Spawn(transform, transform.position + Vector3.up * 0.5f, Colors[Spell], 10, 0.8f, 0.4f, 1.6f, 1f, 1f, 0.7f);
            foreach (DaggerfallEntityBehaviour e in new List<DaggerfallEntityBehaviour>(
                FindLiving(transform.position + Vector3.up, new Vector3(PlateSize / 2f, 1f, PlateSize / 2f))))
                Cast(e);
            yield return new WaitForSeconds(0.6f);
            material.mainTexture = Texture(Spell, Disarmed ? 2 : 0);
            yield return new WaitForSeconds(3.4f);
        }

        void Cast(DaggerfallEntityBehaviour target)
        {
            if (!Harms(target))
                return;
            EffectBundleSettings settings;
            EntityEffectManager effects = target.GetComponent<EntityEffectManager>();
            bool isPlayer = target == GameManager.Instance.PlayerEntityBehaviour;
            if (Spell == Blindness || Spell == Teleport)
            {
                Hits++;
                LastHit = target.name + " " + ElementNames[Spell];
                bool moved = false;
                if (Spell == Teleport)
                    moved = DungeonTrapsMod.Instance.TeleportAway(target, transform.position);
                else if (isPlayer)
                    DungeonTrapsMod.Instance.Blind(BlindSeconds);
                else
                    Hold(target, 2f); // a blinded monster stumbles about
                if (isPlayer)
                    DaggerfallUI.AddHUDText(Spell != Teleport ? "A black flash: you are blinded!" :
                        moved ? "The glyph flares and the world lurches around you!" : "The glyph flares, then fizzles.");
                return;
            }
            if (effects != null && spells.TryGetValue(Spell, out settings))
            {
                // The player counts as the caster, so their saving throws and Spell Absorption apply (DFU skips those
                // without one); monsters get none, so they never turn on themselves.
                effects.AssignBundle(new EntityEffectBundle(settings, isPlayer ? target : null), AssignBundleFlags.BypassChance);
                Hits++;
                LastHit = target.name + " " + ElementNames[Spell];
                if (Spell >= 3)
                    return; // paralysis, silence, curse: no blow to feel
                if (isPlayer)
                {
                    PlayPainVoice(target.Entity.MaxHealth / 4);
                    DungeonTrapsMod.Instance.Flash(0.25f);
                }
                else
                {
                    EnemyReacts(target, target.Entity.MaxHealth / 4);
                }
            }
            else if (Spell < 3)
            {
                Hurt(target, target.transform.position + Vector3.up); // no such spell in this game: plain damage
            }
        }

        /// <summary>The classic spells to cast, by name, once per game.</summary>
        static void LookUpSpells()
        {
            if (spells != null)
                return;
            spells = new Dictionary<int, EffectBundleSettings>();
            EntityEffectBroker broker = GameManager.Instance.EntityEffectBroker;
            for (int k = 0; k < SpellNames.Length; k++)
            {
                foreach (string name in SpellNames[k])
                {
                    if (spells.ContainsKey(k))
                        break;
                    for (int id = 0; id < 200; id++)
                    {
                        SpellRecord.SpellRecordData data;
                        EffectBundleSettings settings;
                        if (broker.GetClassicSpellRecord(id, out data) && string.Equals(data.spellName, name, StringComparison.OrdinalIgnoreCase) &&
                            broker.ClassicSpellRecordDataToEffectBundleSettings(data, BundleTypes.Spell, out settings))
                        {
                            spells[k] = settings;
                            FoundSpells += (FoundSpells.Length > 0 ? ", " : "") + ElementNames[k] + ": " + data.spellName;
                            break;
                        }
                    }
                }
            }
        }

        /// <summary>The glyph's look: 0 faint, 1 flaring, 2 spent (disarmed).</summary>
        static Texture2D Texture(int spell, int state)
        {
            if (textures == null)
                textures = new Texture2D[ElementNames.Length][];
            if (textures[spell] == null)
            {
                textures[spell] = new Texture2D[3];
                float[] strength = { 0.45f, 1f, 0.12f };
                for (int s = 0; s < 3; s++)
                    textures[spell][s] = Draw(Colors[spell], strength[s]);
            }
            return textures[spell][state];
        }

        /// <summary>Two rings, a five-pointed star and tick marks between the rings.</summary>
        static Texture2D Draw(Color color, float strength)
        {
            const int size = 96;
            Texture2D tex = new Texture2D(size, size, TextureFormat.RGBA32, false);
            tex.wrapMode = TextureWrapMode.Clamp;
            Vector2[] star = new Vector2[5];
            for (int i = 0; i < 5; i++)
            {
                float a = Mathf.PI / 2f + i * 2f * Mathf.PI / 5f;
                star[i] = new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * 0.72f;
            }
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    Vector2 p = new Vector2((x + 0.5f) / size * 2f - 1f, (y + 0.5f) / size * 2f - 1f);
                    float r = p.magnitude;
                    float line = Mathf.Min(Mathf.Abs(r - 0.92f), Mathf.Abs(r - 0.76f));
                    for (int i = 0; i < 5; i++)
                        line = Mathf.Min(line, SegmentDistance(p, star[i], star[(i + 2) % 5]));
                    float angle = Mathf.Atan2(p.y, p.x) * 12f / Mathf.PI;
                    if (r > 0.77f && r < 0.91f && Mathf.Abs(angle - Mathf.Round(angle)) < 0.08f)
                        line = 0f;
                    float a2 = Mathf.Clamp01(1f - line / 0.025f) * strength;
                    tex.SetPixel(x, y, new Color(color.r, color.g, color.b, a2));
                }
            }
            tex.Apply();
            return tex;
        }

        static float SegmentDistance(Vector2 p, Vector2 a, Vector2 b)
        {
            Vector2 ab = b - a;
            float t = Mathf.Clamp01(Vector2.Dot(p - a, ab) / ab.sqrMagnitude);
            return (p - (a + ab * t)).magnitude;
        }
    }

    /// <summary>
    /// An iron vent in the floor. Stepping on it releases a cloud of poison gas or sleeping gas (Daggerfall's own Nux
    /// Vomica and Somnalius poisons) that lingers for a few seconds; anyone breathing it in may be poisoned.
    /// </summary>
    public class GasVentTrap : Trap
    {
        const float VentSize = 1f;
        public static readonly Color[] Colors = { new Color(0.45f, 0.7f, 0.25f), new Color(0.65f, 0.55f, 0.85f) };
        public static readonly Poisons[] Gases = { Poisons.Nux_Vomica, Poisons.Somnalius };
        public static readonly string[] GasNames = { "poison gas", "sleeping gas" };
        /// <summary>Index into GasNames (an int: DFU cannot load fields of the mod's own enums).</summary>
        public int Gas;
        /// <summary>Self-test only: skip the saving throw.</summary>
        public static bool TestNoSave;

        public override TrapKind Kind { get { return TrapKind.Gas; } }
        public override float Size { get { return 1.2f; } }
        public override string TriggerName { get { return "vent"; } }
        public override string Description { get { return "An iron vent is set into the floor. Something hisses faintly beneath it."; } }

        public void Setup(int seed)
        {
            Init(seed);
            Gas = new System.Random(seed).Next(Gases.Length);
            Material iron = Tinted(null, new Color(0.24f, 0.23f, 0.22f));
            if (iron.HasProperty("_Metallic"))
                iron.SetFloat("_Metallic", 0.6f);
            // A dark pit under bars in a frame.
            Shader unlit = Shader.Find("Unlit/Color");
            GameObject pit = GameObject.CreatePrimitive(PrimitiveType.Quad);
            pit.name = "Pit";
            pit.layer = VisualLayer;
            Destroy(pit.GetComponent<Collider>());
            pit.transform.SetParent(transform, false);
            pit.transform.localPosition = new Vector3(0f, 0.004f, 0f);
            pit.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            pit.transform.localScale = Vector3.one * (VentSize - 0.1f);
            Material black = unlit != null ? new Material(unlit) : Tinted(null, Color.black);
            black.color = Color.black;
            pit.GetComponent<Renderer>().sharedMaterial = black;
            TriggerRenderers.Add(pit.GetComponent<Renderer>());
            float half = VentSize / 2f;
            Vector3[] framePositions = { new Vector3(0f, 0f, half), new Vector3(0f, 0f, -half), new Vector3(half, 0f, 0f), new Vector3(-half, 0f, 0f) };
            for (int i = 0; i < 4; i++)
            {
                GameObject bar = MakeVisual(PrimitiveType.Cube, "Frame", iron, new Color(0.24f, 0.23f, 0.22f));
                bar.transform.localPosition = framePositions[i] + Vector3.up * 0.02f;
                bar.transform.localScale = i < 2 ? new Vector3(VentSize + 0.08f, 0.04f, 0.08f) : new Vector3(0.08f, 0.04f, VentSize + 0.08f);
                TriggerRenderers.Add(bar.GetComponent<Renderer>());
            }
            for (int i = 0; i < 6; i++)
            {
                GameObject slat = MakeVisual(PrimitiveType.Cube, "Slat", iron, new Color(0.2f, 0.19f, 0.18f));
                slat.transform.localPosition = new Vector3(-half + (i + 1) * VentSize / 7f, 0.015f, 0f);
                slat.transform.localScale = new Vector3(0.05f, 0.03f, VentSize - 0.04f);
                TriggerRenderers.Add(slat.GetComponent<Renderer>());
            }
            AddHandle(new Vector3(0f, 0.1f, 0f), new Vector3(Size, 0.2f, Size));
            FinishSetup();
        }

        protected override IEnumerator Fire()
        {
            audioSource.PlayOneShot(SoundClips.SpellImpactPoison, 1f, 1f);
            yield return StartCoroutine(GasCloud(transform.position, Gas));
            yield return new WaitForSeconds(2f);
        }
    }
}
