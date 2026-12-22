extends Node3D
# BUNNYFALL (2026-12-22, loop FX): renders one looping Binbun VFX scene to numbered PNG frames on black, after letting
# it run for a while so its particles are steady, and writes where the effect's origin lands on the picture
# (origin.json), for tools/loopFxBake.mjs.
# Arguments after --: <scene res path> <out dir> <frames> <warm-up frames> <camera distance> <camera height>
#   <look-at height> <properties JSON>
# The properties JSON is set on the scene's root node before it enters the tree (colours are "#rrggbb" strings).
var fx : Node3D
var cam : Camera3D
var frame := -1
var frames := 30
var warm := 0
var out := ""

func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	out = a[1]
	frames = int(a[2])
	warm = int(a[3])
	var dist := float(a[4])
	var h := float(a[5])
	var ly := float(a[6])
	var props = JSON.parse_string(a[7]) if a.size() > 7 else {}
	DirAccess.make_dir_recursive_absolute(out)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0, 0, 0)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.5, 0.5, 0.5)
	e.glow_enabled = false
	env.environment = e
	add_child(env)
	cam = Camera3D.new()
	cam.fov = 50
	cam.position = Vector3(0, h, dist)
	add_child(cam)
	cam.look_at(Vector3(0, ly, 0))
	fx = load(a[0]).instantiate()
	add_child(fx)
	if props is Dictionary:
		for k in props:
			var v = props[k]
			if v is String and v.begins_with("#"):
				v = Color(v)
			fx.set(k, v)
	if fx.has_method("play"):
		fx.play()
	var o := cam.unproject_position(Vector3.ZERO)
	var f := FileAccess.open(out + "/origin.json", FileAccess.WRITE)
	f.store_string(JSON.stringify({"x": o.x, "y": o.y}))
	f.close()
	RenderingServer.frame_post_draw.connect(_grab)

func _grab() -> void:
	frame += 1
	var n := frame - 2 - warm
	if n < 0:
		return
	if n >= frames:
		get_tree().quit()
		return
	get_viewport().get_texture().get_image().save_png("%s/%03d.png" % [out, n])
