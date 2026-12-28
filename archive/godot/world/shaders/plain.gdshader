shader_type spatial;
// Vertex-coloured surfaces without a texture (letters, plastic, rubber, skin, trim).
uniform vec4 base : source_color = vec4(1.0);
uniform float rough = 0.8;
uniform float metal = 0.0;
uniform float sss = 0.0;
void fragment() {
	ALBEDO = COLOR.rgb * base.rgb; ROUGHNESS = rough; METALLIC = metal; SSS_STRENGTH = sss;
}
