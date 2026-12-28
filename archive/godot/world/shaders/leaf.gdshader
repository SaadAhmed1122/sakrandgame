shader_type spatial;
render_mode cull_disabled, diffuse_lambert_wrap, specular_disabled;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec4 base : source_color = vec4(1.0);
uniform float sway = 0.06;
uniform float cutoff = 0.42;
global uniform float wind;
varying flat float hue;
void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float h = max(VERTEX.y, 0.0);
	VERTEX.x += sin(TIME * 1.7 + w.x * 0.6 + w.z * 0.4) * sway * min(h, 5.0) * 0.22 * (0.35 + wind);
	VERTEX.z += cos(TIME * 1.3 + w.z * 0.7) * sway * min(h, 5.0) * 0.16 * (0.35 + wind);
	hue = fract(sin(dot(MODEL_MATRIX[3].xz, vec2(12.98, 78.23))) * 43758.5);
}
void fragment() {
	vec4 t = texture(albedo_tex, UV);
	ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = cutoff;
	ALBEDO = t.rgb * base.rgb * COLOR.rgb * mix(vec3(0.82, 0.86, 0.8), vec3(1.12, 1.05, 0.88), hue);
	ROUGHNESS = 0.85; BACKLIGHT = t.rgb * 0.35;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
