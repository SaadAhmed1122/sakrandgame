shader_type spatial;
// Sign, banner and billboard atlases; cell chosen by MultiMesh variant or per-node override.
uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec2 cells = vec2(4.0, 16.0);
uniform float back_lit = 0.25;
uniform float flap = 0.0;
instance uniform float cell_override = -1.0;
global uniform float night_amount;
global uniform float power_on;
global uniform float wind;
varying flat vec2 origin;
void vertex() {
	float c = cell_override >= 0.0 ? cell_override : INSTANCE_CUSTOM.x + floor(INSTANCE_CUSTOM.y * 0.0);
	c = mod(floor(c + 0.5), cells.x * cells.y);
	origin = vec2(mod(c, cells.x), floor(c / cells.x));
	if (flap > 0.0) VERTEX.z += sin(TIME * 2.3 + VERTEX.x * 1.4 + MODEL_MATRIX[3].x) * flap * (0.3 + wind) * (1.0 - pow(abs(UV.x * 2.0 - 1.0), 2.0));
}
void fragment() {
	vec2 inset = vec2(0.004, 0.012);
	vec2 uv = (origin + clamp(UV, inset, 1.0 - inset)) / cells;
	vec3 a = texture(atlas, uv).rgb;
	if (!FRONT_FACING) a *= 0.55;
	ALBEDO = a * COLOR.rgb * 0.86; ROUGHNESS = 0.7;
	EMISSION = a * back_lit * night_amount * power_on;
}
