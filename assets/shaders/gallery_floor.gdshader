shader_type canvas_item;

// Procedural dark-marble museum floor with polished stone variation, grout,
// thin brass inlay and a faint drifting sheen. The levels draw it on a
// full-room Polygon2D, which only emits UVs when it carries a texture, so the
// normalized room coordinate is rebuilt from the local vertex position below.
// The marble veining is static (stone does not crawl); only the sheen moves,
// and it is deliberately subtle so it never competes with gameplay read-outs.
uniform vec2 room_size = vec2(1152.0, 648.0);
uniform vec4 stone_base : source_color = vec4(0.105, 0.116, 0.145, 1.0);
uniform vec4 stone_light : source_color = vec4(0.17, 0.18, 0.205, 1.0);
uniform vec4 brass : source_color = vec4(0.62, 0.43, 0.18, 1.0);
uniform float tile_count : hint_range(2.0, 48.0, 1.0) = 18.0;
uniform float grout_width : hint_range(0.005, 0.08, 0.001) = 0.018;
uniform float sheen : hint_range(0.0, 0.6, 0.01) = 0.10;
uniform float animation_speed : hint_range(0.0, 0.3, 0.005) = 0.02;
// How much of `sheen` the moving light band may add (0 = no sweep at all).
uniform float sweep_strength : hint_range(0.0, 1.0, 0.01) = 0.30;

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

void vertex() {
    // Polygon2D has no texture here, so its UV attribute is zero for every
    // vertex. VERTEX is the polygon's local-space position (0..room_size).
    UV = VERTEX / room_size;
}

void fragment() {
    vec2 grid = UV * vec2(tile_count, tile_count * 0.62);
    vec2 cell = fract(grid);
    vec2 id = floor(grid);
    float edge = min(min(cell.x, 1.0-cell.x), min(cell.y, 1.0-cell.y));
    float grout = 1.0 - smoothstep(grout_width, grout_width + 0.012, edge);
    float variation = noise2(id * 0.47 + UV * 2.4) * 0.16 + noise2(UV * 43.0) * 0.025;
    // Static veining: marble does not crawl, so no TIME term here.
    float vein = smoothstep(0.93, 1.0, noise2(UV * vec2(15.0, 7.0)));
    vec3 stone = mix(stone_base.rgb, stone_light.rgb, variation + vein * 0.10);
    float inlay = (1.0 - smoothstep(0.0, 0.006, abs(cell.x - 0.08))) + (1.0 - smoothstep(0.0, 0.006, abs(cell.y - 0.08)));
    // Wide, soft band at low intensity: a slow gleam, not a spotlight.
    float sweep = pow(max(0.0, 1.0 - abs(UV.y - (0.38 + sin(TIME * animation_speed + UV.x * 3.0) * 0.16)) * 3.2), 5.0);
    vec3 color = mix(stone, stone * 0.58, grout * 0.7);
    color = mix(color, brass.rgb, clamp(inlay, 0.0, 0.18) * 0.30);
    color += vec3(sweep * sheen * sweep_strength) * (1.0 - grout);
    float vignette = 1.0 - smoothstep(0.18, 0.9, distance(UV, vec2(0.5)));
    COLOR = vec4(color * mix(0.70, 1.0, vignette), 1.0);
}
