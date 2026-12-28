extends Node
## Autoload "Pools". Reuses instances of a PackedScene. Idle nodes are kept
## outside the tree, so they cost no processing or physics.

const META_KEY := &"_pool_scene"
const META_IDLE := &"_pool_idle"

## PackedScene -> Array[Node] of idle nodes.
var _idle: Dictionary[PackedScene, Array] = {}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Events.world_reset.connect(clear)


func _exit_tree() -> void:
	clear()


## Returns an instance under parent, after pool_reset(). Set the transform next
## and then call reset_physics_interpolation().
func acquire(scene: PackedScene, parent: Node) -> Node:
	if scene == null or parent == null:
		push_error("Pools: acquire needs a scene and a parent")
		return null
	var node := _pop_idle(scene)
	if node == null:
		node = scene.instantiate()
		node.set_meta(META_KEY, scene)
	node.set_meta(META_IDLE, false)
	parent.add_child(node)
	if node.has_method(&"pool_reset"):
		node.call(&"pool_reset")
	return node


## Safe from physics callbacks. A node that did not come from a pool is freed.
func release(node: Node) -> void:
	if not is_instance_valid(node) or node.is_queued_for_deletion():
		return
	if not node.has_meta(META_KEY):
		push_warning("Pools: '%s' did not come from a pool; freeing it" % node.name)
		node.queue_free()
		return
	if node.get_meta(META_IDLE):
		return
	node.set_meta(META_IDLE, true)
	if node.has_method(&"pool_release"):
		node.call(&"pool_release")
	if Engine.is_in_physics_frame():
		# Bodies may not leave the tree while physics callbacks are running.
		_park.call_deferred(node)
	else:
		_park(node)


func clear() -> void:
	for nodes: Array in _idle.values():
		for node: Variant in nodes:
			if is_instance_valid(node):
				(node as Node).free()
	_idle.clear()


func _park(node: Variant) -> void:
	# The World may have been freed between release() and this deferred call.
	if not is_instance_valid(node) or node.is_queued_for_deletion():
		return
	if node.get_parent() != null:
		node.get_parent().remove_child(node)
	var scene: PackedScene = node.get_meta(META_KEY)
	if not _idle.has(scene):
		_idle[scene] = []
	_idle[scene].append(node)


func _pop_idle(scene: PackedScene) -> Node:
	var nodes: Array = _idle.get(scene, [])
	while not nodes.is_empty():
		var node: Variant = nodes.pop_back()
		if is_instance_valid(node):
			return node
	return null
