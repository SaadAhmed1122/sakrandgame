shader_type spatial;
// Street, shop and vehicle lamps. grid = 1 follows night and mains power; vehicles use the lamp instance value.
uniform vec4 glow : source_color = vec4(1.0, 0.86, 0.62, 1.0);
uniform float energy = 5.0;
uniform float grid = 1.0;
uniform float blink = 0.0;
instance uniform float lamp = 0.0;
global uniform float night_amount;
global uniform float power_on;
void fragment() {
	float on = max(grid * night_amount * power_on, lamp);
	if (blink > 0.0) on *= step(0.5, fract(TIME * 1.6 + blink));
	ALBEDO = mix(COLOR.rgb, glow.rgb, 0.4) * 0.8; ROUGHNESS = 0.2; SPECULAR = 0.6;
	EMISSION = glow.rgb * mix(vec3(1.0), COLOR.rgb, 0.5) * energy * on;
}
