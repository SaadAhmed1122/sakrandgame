shader_type spatial;
// Distant buildings: one box per building with painted-on storeys, sign band and dark openings.
global uniform float night_amount;
global uniform float power_on;
varying flat vec3 col; varying flat float seed; varying vec3 lp; varying flat vec3 size; varying vec3 ln;
void vertex() {
	col = INSTANCE_CUSTOM.rgb; seed = INSTANCE_CUSTOM.a; lp = VERTEX; ln = NORMAL;
	size = vec3(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz), length(MODEL_MATRIX[2].xyz));
}
void fragment() {
	vec3 a = col; float y = lp.y * size.y; float e = 0.0;
	if (ln.y > 0.5) a = vec3(0.50, 0.42, 0.31);
	else {
		float u = (abs(ln.z) > 0.5 ? lp.x * size.x : lp.z * size.z) + 50.0;
		if (ln.z > 0.5 && seed < 0.5) { // shop front
			if (y > 2.7 && y < 3.6) a = 0.5 + 0.35 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + seed * 9.0));
			else if (y < 2.6 && abs(lp.x) < 0.42) a = mix(vec3(0.10), col * 0.55, step(0.18, fract(seed * 13.0)));
		} else if (y > 1.0) {
			float win = step(0.62, fract(u / 2.6)) * step(0.35, fract(y / 3.3)) * step(fract(y / 3.3), 0.72);
			a = mix(a, vec3(0.13, 0.12, 0.11), win * 0.75);
			e = win * step(0.72, fract(sin(floor(u / 2.6) * 17.0 + seed * 91.0) * 437.0));
		}
		a *= mix(0.72, 1.0, smoothstep(0.0, 1.4, y));
	}
	ALBEDO = a; ROUGHNESS = 0.95;
	EMISSION = vec3(1.0, 0.76, 0.42) * e * night_amount * power_on * 1.4;
}
