shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
global uniform float night_amount;
void fragment() {
	ALBEDO = vec3(0.022, 0.02, 0.018) * (1.0 - 0.8 * night_amount);
	ALPHA = smoothstep(210.0, 60.0, length(VERTEX)) * 0.9;
}
