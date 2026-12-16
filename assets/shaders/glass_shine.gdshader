shader_type canvas_item;

// Subtle travelling shine for the glass frame sprite (assets/sprites/glass_frame.svg).
// A soft diagonal band sweeps slowly across the texture and lightens it toward
// white; alpha is preserved so the semi-transparent glass fill still blends over
// the players. Attach as a ShaderMaterial on the glass frame Sprite2D only —
// do not apply to bob.svg / joe.svg.

/// Peak lightening of the texture colour inside the shine band (0 = off).
uniform float shine_strength : hint_range(0.0, 1.0) = 0.25;
/// How fast the band travels across the texture (UV units per second).
uniform float sweep_speed = 0.06;
/// Half-width of the shine band in UV space (phase units).
uniform float band_half_width : hint_range(0.02, 0.5) = 0.18;

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	float diagonal = UV.x * 0.85 + UV.y * 0.15;
	float phase = fract(diagonal - TIME * sweep_speed);
	float shine = clamp(1.0 - abs(phase - 0.20) / band_half_width, 0.0, 1.0);
	shine *= shine;
	vec3 lit = mix(tex.rgb, vec3(1.0), shine * shine_strength * tex.a);
	COLOR = vec4(lit, tex.a);
}
