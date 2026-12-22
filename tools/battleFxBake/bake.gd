extends Node3D
# BUNNYFALL (2026-12-21, battle FX): renders one Binbun VFX scene to numbered PNG frames on black, and writes where the
# effect's origin lands on the picture (origin.json), for tools/battleFxBake.mjs.
# Arguments after --: <scene res path> <out dir> <frames> <camera distance> <camera height> <look-at height>
var fx : Node3D
var cam : Camera3D
var frame := -1
var frames := 30
var out := ""

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	out = a[1]
	frames = int(a[2])
	var dist := float(a[3])
	var h := float(a[4])
	var ly := float(a[5])
	DirAccess.make_dir_recursive_absolute(out)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0, 0, 0)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.5, 0.5, 0.5)
	e.glow_enabled = true
	env.environment = e
	add_child(env)
	cam = Camera3D.new()
	cam.fov = 50
	cam.position = Vector3(0, h, dist)
	add_child(cam)
	cam.look_at(Vector3(0, ly, 0))
	fx = load(a[0]).instantiate()
	if "one_shot" in fx:
		fx.one_shot = true
	add_child(fx)
	if fx.has_method("play"):
		fx.play()
	var o := cam.unproject_position(Vector3.ZERO)
	var f := FileAccess.open(out + "/origin.json", FileAccess.WRITE)
	f.store_string(JSON.stringify({"x": o.x, "y": o.y}))
	f.close()
	RenderingServer.frame_post_draw.connect(_grab)

func _grab() -> void:
	frame += 1
	if frame < 2:
		return
	var n := frame - 2
	if n >= frames:
		get_tree().quit()
		return
	get_viewport().get_texture().get_image().save_png("%s/%03d.png" % [out, n])
