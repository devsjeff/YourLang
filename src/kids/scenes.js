// The world behind each stage and each land on the map, drawn here as SVG.
//
// The backgrounds are flat and soft, with no outlines, so that the things a child can touch (Pip and
// the animals, which have dark outlines) stand out in front of them. The picture is 400 by 300 and
// keeps its bottom edge; on a tall phone only x 80 to 320 is sure to be seen, so the thing that says
// where we are sits there.

const rect = (x, y, w, h, fill, rx = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const disc = (x, y, r, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const oval = (x, y, rx, ry, fill, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ""}/>`;
const shape = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, stroke, width, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const each = (list, draw) => list.map((item, i) => draw(...(Array.isArray(item) ? item : [item]), i)).join("");
const range = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");

/** A rolling piece of land from height `y` down to the bottom. */
const land = (y, fill, swell = 9) => shape(`M0 ${y}C70 ${y - swell} 120 ${y + swell} 200 ${y}S330 ${y - swell} 400 ${y + swell / 2}V300H0Z`, fill);
const tree = (x, y, s, crown = "#4caf62", trunk = "#96633f") =>
  rect(x - 4 * s, y - 30 * s, 8 * s, 32 * s, trunk, 3 * s)
  + disc(x, y - 43 * s, 21 * s, crown) + disc(x - 15 * s, y - 30 * s, 15 * s, crown) + disc(x + 15 * s, y - 30 * s, 15 * s, crown);
const pine = (x, y, s, fill = "#3d8b63") =>
  rect(x - 3 * s, y - 10 * s, 6 * s, 12 * s, "#8a5f40")
  + shape(`M${x} ${y - 62 * s}L${x + 19 * s} ${y - 36 * s}H${x + 9 * s}L${x + 24 * s} ${y - 8 * s}H${x - 24 * s}L${x - 9 * s} ${y - 36 * s}H${x - 19 * s}Z`, fill);
const flower = (x, y, petal, s = 1) =>
  line(`M${x} ${y}v${13 * s}`, "#4c9a4f", 2.4 * s)
  + each([0, 72, 144, 216, 288], (a) => disc((x + Math.cos(a * Math.PI / 180) * 5 * s).toFixed(1), (y + Math.sin(a * Math.PI / 180) * 5 * s).toFixed(1), 4 * s, petal))
  + disc(x, y, 3.2 * s, "#ffe066");
/** A palm: a leaning trunk and a crown of long leaves. */
const palm = (x, y, s, lean) => {
  const tx = x + 22 * lean * s, ty = y - 140 * s;
  return line(`M${x} ${y}Q${x - 2 * lean * s} ${y - 80 * s} ${tx} ${ty}`, "#a8744a", 11 * s)
    + each([-178, -142, -108, -72, -38, -2], (a) => oval((tx + Math.cos(a * Math.PI / 180) * 27 * s).toFixed(1), (ty + Math.sin(a * Math.PI / 180) * 20 * s).toFixed(1), 30 * s, 8 * s, "#3f9d55", a > -90 ? a + 90 - 50 : a + 90 + 50))
    + disc(tx - 6 * s, ty + 5 * s, 5.5 * s, "#8a5a34") + disc(tx + 6 * s, ty + 6 * s, 5.5 * s, "#8a5a34");
};
const butterfly = (x, y, wing) => oval(x - 6, y - 2, 6, 5, wing, -25) + oval(x + 6, y - 2, 6, 5, wing, 25) + oval(x - 4, y + 5, 4, 3.5, wing, 20) + oval(x + 4, y + 5, 4, 3.5, wing, -20) + rect(x - 1.5, y - 6, 3, 13, "#3b2a55", 1.5);
const mountain = (x, y, w, h, fill, snow = "") =>
  shape(`M${x - w / 2} ${y}L${x} ${y - h}L${x + w / 2} ${y}Z`, fill)
  + (snow ? shape(`M${x - w * .14} ${y - h * .72}L${x} ${y - h}L${x + w * .14} ${y - h * .72}l${-w * .05} ${h * .07}l${-w * .045} ${-h * .06}l${-w * .045} ${h * .07}l${-w * .05} ${-h * .06}Z`, snow) : "");

const sky = (fill) => rect(0, 0, 400, 300, fill) + rect(0, 120, 400, 180, "#ffffff", 0, 'opacity=".22"');

const SCENES = {
  jungle: () => sky("#b8ecc1")
    + range(11, (i) => disc(i * 40 + (i % 2) * 9, 152 + (i % 3) * 9, 36, "#93d69c"))
    + range(8, (i) => disc(i * 56 + 6, 186 - (i % 2) * 8, 32, "#64bf73"))
    + land(194, "#d7f2a6")
    + palm(88, 224, .92, -.6) + palm(318, 230, .98, .8)
    + each([[62, 92], [152, 46], [338, 78]], (x, len) => line(`M${x} -4C${x - 7} ${len * .4} ${x + 9} ${len * .7} ${x} ${len}`, "#3e8e50", 3.5)
      + oval(x - 7, len * .45, 8, 4.5, "#4fae62", -35) + oval(x + 8, len * .72, 8, 4.5, "#4fae62", 35) + oval(x, len + 4, 7, 4.5, "#4fae62", 80))
    + each([[6, 268, -38], [34, 292, -8], [394, 266, 40], [366, 294, 10]], (x, y, turn) => oval(x, y, 46, 17, "#4aa85d", turn) + line(`M${x - 34} ${y}h68`, "#83cf8c", 2, `transform="rotate(${turn} ${x} ${y})"`))
    + butterfly(138, 112, "#ff7ab0") + butterfly(268, 84, "#ffb627")
    + flower(66, 246, "#ff6f91") + flower(342, 250, "#a98cf0"),

  friends: () => sky("#bfe8ff")
    + land(158, "#93d27c", 16) + land(188, "#a8dd72", 6)
    + each([[24, 300], [120, 300], [290, 300], [390, 300]], (x) => line(`M200 190L${x} 300`, "#98d062", 5))
    // barn and silo
    + rect(346, 110, 28, 82, "#d3dbea", 4) + oval(360, 110, 14, 11, "#aab6d0") + line("M346 134h28M346 158h28", "#b8c3da", 3)
    + rect(264, 134, 76, 58, "#e0625c") + shape("M256 137L302 98L348 137Z", "#a8403c")
    + rect(289, 156, 27, 36, "#fff1dc", 3) + line("M289 156l27 36M316 156l-27 36", "#e0625c", 3) + disc(302, 122, 8, "#fff1dc")
    // fence
    + rect(0, 190, 400, 4.5, "#fff8ea") + rect(0, 201, 400, 4.5, "#fff8ea") + range(19, (i) => rect(i * 22 + 2, 182, 6, 27, "#fff8ea", 3))
    + each([[70, 226, 1], [104, 232, .8]], (x, y, s) => rect(x - 22 * s, y - 15 * s, 44 * s, 30 * s, "#ffd45c", 9 * s) + line(`M${x - 8 * s} ${y - 14 * s}v${28 * s}M${x + 8 * s} ${y - 14 * s}v${28 * s}`, "#e8b03a", 2.5))
    + each([[34, 244], [374, 240], [394, 262]], (x, y) => flower(x, y, "#ffc21f", 1.7) + disc(x, y, 6, "#8a5a34")),

  town: () => sky("#ffd6e8")
    + each([[0, 134, 52], [64, 120, 40], [150, 138, 58], [236, 112, 36], [300, 130, 56], [366, 118, 40]], (x, y, w) => rect(x, y, w, 70, "#f4bcd8", 4))
    + each([[44, 196, 58, 56, "#ff9f7a", "#d6705a"], [112, 196, 72, 72, "#7cc3f5", "#4f8fd0"], [214, 196, 60, 62, "#ffd15c", "#e0972f"], [284, 196, 66, 76, "#b59cf2", "#8466d6"], [356, 196, 56, 54, "#85d9a8", "#48ab76"]],
      (x, y, w, h, wall, roof) => rect(x - w / 2, y - h, w, h, wall, 3) + shape(`M${x - w / 2 - 7} ${y - h + 2}L${x} ${y - h - 30}L${x + w / 2 + 7} ${y - h + 2}Z`, roof)
        + each([-w * .26, w * .26], (dx) => rect(x + dx - 7.5, y - h + 13, 15, 15, "#fffbe8", 3) + line(`M${x + dx} ${y - h + 13}v15M${x + dx - 7.5} ${y - h + 20.5}h15`, wall, 2))
        + rect(x - 8, y - 24, 16, 24, roof, 6))
    + tree(166, 196, .7) + tree(390, 196, .8)
    + rect(0, 196, 400, 20, "#bdb3d9") + range(10, (i) => rect(i * 42 + 8, 204.5, 20, 3.5, "#ffffff", 2))
    + rect(0, 216, 400, 84, "#ffe9b8") + range(7, (i) => line(`M${i * 70 - 6} 300L${i * 56 + 32} 216`, "#f5d999", 2))
,

  fair: () => sky("#cdd9ff")
    // ferris wheel
    + line("M130 118L100 196M130 118L160 196", "#8b86c9", 7)
    + disc(130, 118, 64, "none", 'stroke="#8e7ee8" stroke-width="5"') + disc(130, 118, 50, "none", 'stroke="#b9aef5" stroke-width="3"')
    + range(8, (i) => line(`M130 118L${(130 + 64 * Math.cos(i * Math.PI / 4)).toFixed(1)} ${(118 + 64 * Math.sin(i * Math.PI / 4)).toFixed(1)}`, "#a79cf0", 2.5))
    + range(8, (i) => rect((130 + 64 * Math.cos(i * Math.PI / 4) - 9).toFixed(1), (118 + 64 * Math.sin(i * Math.PI / 4) - 6).toFixed(1), 18, 15, ["#ff6f91", "#ffc933", "#4cc9f0", "#3ddc84"][i % 4], 6))
    + disc(130, 118, 9, "#6d5bd0")
    // striped tent
    + shape("M250 128h100v68H250Z", "#fff6ef") + range(4, (i) => rect(250 + i * 25 + 12, 128, 13, 68, "#ff6b6b"))
    + shape("M240 130L300 80L360 130Z", "#ff6b6b") + shape("M270 130L300 80L330 130Z", "#fff6ef") + shape("M290 130L300 80L310 130Z", "#ff6b6b")
    + shape("M286 196c0-22 4-36 14-36s14 14 14 36Z", "#8f3f66") + line("M300 80V62", "#6c648f", 2.5) + shape("M300 62l20 6-20 7Z", "#ffc933")
    + land(194, "#ffd9a8", 3)
    // bunting
    + line("M-4 26Q200 70 404 26", "#8b86c9", 2)
    + range(13, (i) => { const x = i * 32 + 6, t = (x + 4) / 408, y = 26 + 2 * t * (1 - t) * 44; return shape(`M${x} ${y.toFixed(1)}h18l-9 20Z`, ["#ff6f91", "#ffc933", "#3ddc84", "#4cc9f0"][i % 4]); })
    + each([[212, 106, "#ff6f91"], [227, 92, "#ffc933"], [240, 110, "#4cc9f0"]], (x, y, c) => line(`M${x} ${y + 12}Q226 150 224 188`, "#8b86c9", 1.2) + oval(x, y, 10, 13, c))
    + rect(30, 168, 46, 28, "#7c6bd6", 4) + shape("M24 170L53 148L82 170Z", "#ffc933"),

  farm: () => sky("#bfe9ff")
    + land(152, "#b4e287", 14) + land(188, "#c9ee9a", 5)
    + range(7, (i) => tree(i * 62 + 16, 178 + (i % 2) * 4, .62, "#86c961") + each([[-8, -30], [6, -36], [12, -20]], (dx, dy) => disc(i * 62 + 16 + dx, 178 + (i % 2) * 4 + dy, 3, "#f0564f")))
    + shape("M186 188C184 222 160 262 138 300H262C240 262 216 222 214 188Z", "#ead69d")
    + each([[92, 214, 1.35], [318, 210, 1.25]], (x, y, s) => tree(x, y, s, "#5fb552")
      + each([[-18, -34], [-4, -52], [14, -42], [20, -28], [-6, -30], [6, -22]], (dx, dy) => disc(x + dx * s, y + dy * s, 4.6 * s, "#f0564f")))
    + rect(346, 232, 44, 26, "#c98d4f", 4) + line("M346 241h44M346 250h44", "#a56c33", 2) + each([354, 366, 378], (x) => disc(x, 231, 7, "#f0564f"))
    + oval(46, 246, 25, 8, "#a56c33") + shape("M22 246q4 22 24 22t24-22Z", "#c98d4f") + each([36, 48, 59], (x) => disc(x, 243, 7, "#f0564f")),

  toys: () => sky("#e6d6ff") + rect(0, 0, 400, 196, "#e9dbff")
    + range(60, (i) => disc((i % 10) * 42 + 14 + (Math.floor(i / 10) % 2) * 21, Math.floor(i / 10) * 32 + 12, 2.6, "#ffffff", 'opacity=".75"'))
    // window
    + rect(154, 46, 92, 84, "#ffffff", 10) + rect(161, 53, 78, 70, "#aee0ff", 5) + disc(221, 71, 10, "#ffd84d")
    + shape("M161 123q22-34 46-16t32 4v12Z", "#9ed67f") + line("M200 53v70M161 88h78", "#ffffff", 5)
    + shape("M146 40q22 32 6 96h-16q8-50-4-96Z", "#ff9ecb") + shape("M254 40q-22 32-6 96h16q-8-50 4-96Z", "#ff9ecb") + rect(126, 36, 148, 8, "#e0689f", 4)
    // shelves
    + rect(40, 120, 90, 8, "#b98a63", 3) + each([[48, "#ff6f61", "A"], [72, "#4cc9f0", "B"], [96, "#ffc933", "C"]], (x, c, t) => rect(x, 98, 22, 22, c, 5) + `<text x="${x + 11}" y="115" font-family="sans-serif" font-weight="800" font-size="15" text-anchor="middle" fill="#fff">${t}</text>`)
    + rect(272, 138, 94, 8, "#b98a63", 3) + disc(292, 123, 15, "#3ddc84") + line("M279 116q13 10 26 0", "#ffffff", 3)
    + disc(336, 124, 15, "#c68a58") + disc(325, 110, 6.5, "#c68a58") + disc(347, 110, 6.5, "#c68a58") + oval(336, 130, 7, 5, "#f0cfa8") + disc(331, 120, 2, "#3b2a55") + disc(341, 120, 2, "#3b2a55")
    // floor, rug and toy box
    + rect(0, 196, 400, 104, "#ffd9c2") + range(9, (i) => line(`M${i * 50} 196L${i * 62 - 48} 300`, "#f2c2a2", 2))
    + oval(200, 264, 138, 30, "#ff9ecb") + oval(200, 264, 104, 21, "#ffc4de")
    + rect(56, 208, 62, 36, "#8b6fe0", 6) + rect(52, 202, 70, 12, "#6f52c9", 5) + disc(87, 229, 7, "#ffc933"),

  hill: () => sky("#c4d6ee")
    + shape("M0 168C50 120 108 116 172 150s98 6 132-12 62-10 96 8V300H0Z", "#9dc2a8")
    + rect(234, 140, 40, 30, "#fff0d8", 2) + shape("M228 142L254 118L280 142Z", "#d9605a") + rect(247, 152, 13, 18, "#8a5a44", 3)
    + land(178, "#abd69c", 14) + land(206, "#bfe6b0", 6)
    + pine(90, 196, 1.15) + pine(116, 200, .75, "#4c9c72") + pine(306, 194, .85, "#4c9c72") + pine(334, 202, 1.2) + pine(34, 208, 1) + pine(378, 204, .8, "#4c9c72")
    + each([[92, 258, 34], [316, 274, 40], [214, 292, 30]], (x, y, rx) => oval(x, y, rx, 7, "#a5c6ee") + oval(x - rx * .3, y - 1.5, rx * .3, 2, "#e4f0ff"))
    + line("M356 224v34q0 8-9 6", "#8a5a44", 3.5) + shape("M326 226q4-28 30-28t30 28q-10-7-20 0-10-7-20 0-10-7-20 0Z", "#ff6f7d"),

  train: () => sky("#ffe0b0")
    + mountain(92, 192, 190, 92, "#e2b48c", "#fff6e9") + mountain(250, 192, 210, 112, "#d7a57c", "#fff6e9") + mountain(372, 192, 160, 78, "#e2b48c")
    + land(188, "#d9c7a5", 4)
    + range(26, (i) => rect(i * 16 + 2, 205, 7, 22, "#a88566", 2)) + rect(0, 208, 400, 3.5, "#7b685a") + rect(0, 220, 400, 3.5, "#7b685a")
    // a little steam train
    + rect(120, 178, 36, 24, "#e2574f", 6) + rect(146, 164, 24, 38, "#c9423c", 4) + rect(151, 170, 14, 11, "#ffe9b8", 2) + rect(127, 165, 9, 15, "#5b4a6e", 2)
    + disc(131, 152, 8, "#fffaf2") + disc(121, 139, 10, "#fffaf2", 'opacity=".85"') + disc(107, 128, 12, "#fffaf2", 'opacity=".6"')
    + rect(176, 180, 44, 22, "#4f8fe0", 5) + rect(226, 180, 44, 22, "#44b77d", 5) + line("M170 195h6M220 195h6", "#5b4a6e", 4)
    + each([184, 196, 208, 234, 246, 258], (x) => rect(x - 3, 185, 8, 8, "#fff6df", 2))
    + each([130, 160, 186, 210, 236, 260], (x) => disc(x, 204, 6.5, "#4a3d5c") + disc(x, 204, 2, "#d9c7a5"))
    + each([[46, 232, 1], [358, 250, 1.2]], (x, y, s) => line(`M${x} ${y}v${-40 * s}`, "#5aa86a", 10 * s) + line(`M${x - 2} ${y - 18 * s}h${-12 * s}v${-12 * s}M${x + 2} ${y - 24 * s}h${12 * s}v${-10 * s}`, "#5aa86a", 6.5 * s)),

  magic: () => sky("#d9ccff")
    + each([[52, 58, 6], [110, 34, 4], [130, 104, 5], [276, 46, 6], [352, 92, 4], [318, 30, 3], [40, 130, 3]], (x, y, r) => shape(`M${x} ${y - r * 1.8}Q${x} ${y} ${x + r * 1.8} ${y}Q${x} ${y} ${x} ${y + r * 1.8}Q${x} ${y} ${x - r * 1.8} ${y}Q${x} ${y} ${x} ${y - r * 1.8}Z`, "#ffffff"))
    + land(164, "#a5d2c6", 18)
    // castle
    + rect(168, 108, 64, 80, "#c6b2f4") + rect(144, 122, 28, 66, "#b49ded") + rect(228, 122, 28, 66, "#b49ded")
    + range(5, (i) => rect(168 + i * 14, 100, 8, 10, "#c6b2f4"))
    + shape("M140 124L158 86L176 124Z", "#7b52e0") + shape("M224 124L242 86L260 124Z", "#7b52e0") + shape("M184 102L200 62L216 102Z", "#6a3fd8")
    + line("M158 86V72M242 86V72M200 62V46", "#5b4a8a", 2) + shape("M158 72l15 5-15 5Z", "#ffc933") + shape("M242 72l15 5-15 5Z", "#ffc933") + shape("M200 46l17 6-17 6Z", "#ff6f91")
    + shape("M187 188v-22q0-13 13-13t13 13v22Z", "#5a3bb0") + each([[152, 140], [236, 140], [180, 122], [210, 122]], (x, y) => rect(x, y, 11, 16, "#ffe27a", 5.5))
    + land(188, "#b9e4d6", 4) + shape("M188 188C184 224 164 262 146 300H254C236 262 216 224 212 188Z", "#e6dcff")
    + oval(70, 246, 17, 16, "#ff7ab0") + rect(64, 220, 12, 16, "#ff9ec4", 3) + rect(62, 217, 16, 6, "#8a5a44", 2) + disc(64, 241, 3.5, "#ffd1e3")
    + shape("M312 262L334 208L356 262Z", "#3f2f8f") + oval(334, 263, 34, 8, "#3f2f8f") + rect(318, 248, 32, 7, "#ffc933", 2) + disc(332, 232, 3, "#ffe27a"),

  rocket: () => rect(0, 0, 400, 300, "#2c2a6b") + rect(0, 0, 400, 96, "#232159")
    + range(40, (i) => disc((i * 97) % 400, (i * 53) % 180, (i % 3) * .5 + .8, "#ffffff", `opacity="${.35 + (i % 4) * .17}"`))
    + disc(108, 78, 24, "#ff9f6b") + oval(108, 78, 40, 8, "none", -18).replace('fill="none"', 'fill="none" stroke="#ffd59a" stroke-width="5"') + disc(100, 70, 7, "#ffb98c")
    + disc(286, 46, 12, "#7ad7ff") + disc(44, 148, 8, "#c58bff") + disc(360, 110, 5, "#ffe27a")
    + shape("M0 194L58 146L96 180L150 138L204 188L262 158L316 196L360 164L400 190V300H0Z", "#4d46a4")
    + land(196, "#7f6bd0", 7)
    + each([[58, 236, 26], [148, 280, 34], [330, 254, 30], [240, 222, 14]], (x, y, rx) => oval(x, y, rx, rx * .3, "#6a58bb") + oval(x, y + rx * .08, rx * .72, rx * .17, "#8d7bdb"))
    // a rocket on its stand
    + line("M338 196V104M352 196V104M338 112l14 22M352 134l-14 22M338 156l14 22", "#a99ee8", 3)
    + shape("M298 186v-60q0-34 16-48 16 14 16 48v60Z", "#f4f1ff") + shape("M314 78q11 10 14 26h-28q3-16 14-26Z", "#ff5d62") + disc(314, 130, 8, "#7ad7ff") + disc(314, 130, 8, "none", 'stroke="#b9aef2" stroke-width="3"')
    + shape("M298 158l-16 34h16Z", "#ff5d62") + shape("M330 158l16 34h-16Z", "#ff5d62") + rect(302, 186, 24, 8, "#8d86c4", 2),

  bugs: () => sky("#c9f2e4")
    + each([[26, 124, 30], [384, 116, -32], [56, 180, 62]], (x, y, turn) => oval(x, y, 66, 30, "#6fcd92", turn) + line(`M${x - 58} ${y}h116`, "#a6e6bd", 3, `transform="rotate(${turn} ${x} ${y})"`))
    // the hospital, with a sticking plaster for its sign
    + rect(146, 116, 108, 74, "#ffffff", 4) + shape("M138 120L200 82L262 120Z", "#57bfae") + rect(188, 152, 24, 38, "#57bfae", 10)
    + each([[156, 134], [156, 162], [228, 134], [228, 162]], (x, y) => rect(x, y, 16, 17, "#bfe3ff", 3))
    + `<g transform="rotate(-32 200 120)">${rect(180, 112, 40, 16, "#f4bd80", 8)}${rect(192, 112, 16, 16, "#fbd9b0", 2)}${each([[196, 117], [204, 117], [196, 123], [204, 123]], (x, y) => disc(x, y, 1.4, "#c9874a"))}</g>`
    + rect(0, 190, 400, 110, "#bfe3ff") + range(11, (i) => line(`M${i * 40} 190L${i * 56 - 80} 300`, "#a6cff2", 2)) + line("M0 214h400M0 248h400M0 284h400", "#a6cff2", 2)
    + each([[96, 208, 1], [312, 214, 1.25]], (x, y, s) => rect(x - 6 * s, y - 14 * s, 12 * s, 18 * s, "#fff6e6", 5 * s) + shape(`M${x - 20 * s} ${y - 12 * s}q2-22 ${20 * s} -22t${20 * s} 22Z`, "#ff6b62") + disc(x - 8 * s, y - 22 * s, 3.4 * s, "#fff") + disc(x + 7 * s, y - 25 * s, 3 * s, "#fff") + disc(x + 10 * s, y - 16 * s, 2.4 * s, "#fff"))
    + each([[52, 248], [344, 268]], (x, y) => disc(x + 11, y, 6, "#3b2a55") + disc(x, y, 12, "#ff5d52") + line(`M${x - 11} ${y}h22`, "#3b2a55", 1.8) + each([[-5, -5], [3, -6], [-4, 6], [5, 5]], (dx, dy) => disc(x + dx, y + dy, 2.4, "#3b2a55"))),

  cricket: () => sky("#bfe6ff")
    // the crowd and the lights
    + shape("M0 124C90 100 310 100 400 124V176H0Z", "#8c9ed4") + shape("M0 124C90 100 310 100 400 124v8C310 108 90 108 0 132Z", "#6677b4")
    + range(96, (i) => disc((i % 32) * 13 + 3 + (Math.floor(i / 32) % 2) * 6, 138 + Math.floor(i / 32) * 11 + Math.round(Math.abs((i % 32) - 16) * .35), 3.6, ["#ffe27a", "#ff8fa3", "#ffffff", "#7be0a3", "#ffb26b"][(i * 7) % 5]))
    + each([58, 342], (x) => line(`M${x} 120V52`, "#8b93ad", 4) + rect(x - 19, 34, 38, 24, "#6b7394", 4) + range(6, (i) => disc(x - 11 + (i % 3) * 11, 41 + Math.floor(i / 3) * 10, 3.6, "#fff6b8")))
    + rect(0, 170, 400, 130, "#9fdc7a") + each([[182, 14], [214, 22], [258, 30]], (y, h) => rect(0, y, 400, h / 2, "#93d26e"))
    + line("M0 188C110 168 290 168 400 188", "#ffffff", 3)
    + shape("M178 184h44l40 116H138Z", "#e9d19a") + line("M170 206h60M150 262h100", "#fff8e6", 2.5)
    + each([191, 199, 207], (x) => rect(x - 1.5, 160, 3.4, 30, "#f7e2b0", 1.5)) + line("M189 160h22", "#f7e2b0", 3)
    + `<g transform="rotate(38 84 248)">${rect(77, 222, 14, 46, "#e8c27e", 5)}${rect(81, 204, 6, 20, "#8a5a44", 3)}</g>` + disc(112, 264, 8, "#d8453d") + line("M106 260q6 5 12 0", "#fff", 1.4),

  tour: () => sky("#cfe0ff")
    // a balloon, and places from around the world
    + shape("M206 14c22 0 34 15 34 32 0 18-22 30-28 42h-12c-6-12-28-24-28-42 0-17 12-32 34-32Z", "#ff8a5c") + shape("M206 14c10 0 14 15 14 32 0 18-8 30-10 42h-8c-2-12-10-24-10-42 0-17 4-32 14-32Z", "#ffd15c") + line("M200 88l1 10M212 88l-1 10", "#8a5a44", 1.5) + rect(198, 97, 16, 11, "#8a5a44", 2)
    + mountain(352, 190, 140, 82, "#98a8dc", "#ffffff")
    + mountain(36, 190, 92, 58, "#e3bd85") + mountain(82, 190, 70, 42, "#d6ab72")
    + shape("M112 190q18-30 23-92h6q5 62 23 92h-11q-15-30-15-30t-15 30Z", "#8b93c4") + rect(126, 138, 24, 4, "#8b93c4") + rect(122, 160, 32, 4, "#8b93c4") + line("M138 98V82", "#8b93c4", 2)
    // Taj Mahal
    + rect(218, 148, 80, 42, "#fdf7ff") + shape("M236 150c-6-24 22-30 22-44 0 14 28 20 22 44Z", "#fdf7ff") + line("M258 106v-9", "#c9b9e8", 2.5)
    + each([224, 292], (x) => oval(x, 146, 9, 10, "#efe6fb"))
    + each([206, 310], (x) => rect(x - 4, 122, 8, 68, "#f1e9fc") + oval(x, 120, 6.5, 8, "#fdf7ff"))
    + shape("M246 190v-20q12-18 24 0v20Z", "#b9a8e0") + each([226, 282], (x) => shape(`M${x} 190v-14q7-10 14 0v14Z`, "#cbbcea")) + rect(200, 188, 116, 8, "#e2d6f6")
    + land(194, "#ffe2b8", 4) + line("M20 280C90 232 160 300 232 254S340 230 392 262", "#c9955c", 3, 'stroke-dasharray="3 10"')
    + rect(352, 232, 36, 28, "#4f8fe0", 6) + line("M362 232v-7h16v7", "#3b6db0", 3) + line("M360 232v28M380 232v28", "#3b6db0", 2.5),

  games: () => rect(0, 0, 400, 300, "#c9c4ff")
    + each([[-20, 80], [60, -20], [330, -10], [390, 90]], (x, y) => line(`M${x} ${y}l50 50`, "#ffffff", 10, 'opacity=".35"'))
    // two arcade machines
    + each([[78, "#6d4bd8", "#4a2fa8"], [322, "#ff6f9c", "#d44a78"]], (x, body, dark) => shape(`M${x - 30} 196V98q0-10 10-10h40q10 0 10 10v98Z`, body) + rect(x - 24, 96, 48, 14, "#ffd84d", 4)
      + rect(x - 23, 116, 46, 34, "#241c54", 5) + shape(`M${x - 34} 156h68l-6 14h-56Z`, dark) + line(`M${x - 12} 162v-8`, "#f4f1ff", 3) + disc(x - 12, 153, 4.5, "#ff5d62") + disc(x + 6, 162, 3.5, "#3ddc84") + disc(x + 17, 162, 3.5, "#4cc9f0"))
    + rect(68, 126, 7, 7, "#3ddc84") + rect(81, 126, 7, 7, "#3ddc84") + rect(70, 139, 17, 4, "#3ddc84") + rect(311, 126, 8, 8, "#ffd84d") + rect(323, 134, 8, 8, "#ffd84d")
    // pixel hearts and a star
    + each([[168, 62, "#ff6f91", 6], [238, 92, "#ff6f91", 4.5], [124, 40, "#ffffff", 3.5]], (x, y, c, s) => each(["01100110", "11111111", "11111111", "01111110", "00111100", "00011000"], (row, r) => [...row].map((on, col) => (on === "1" ? rect(x + col * s, y + r * s, s, s, c) : "")).join("")))
    + shape("M276 42l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2Z", "#ffd84d")
    + range(24, (i) => rect((i % 8) * 50, 196 + Math.floor(i / 8) * 35, 50, 35, (i + Math.floor(i / 8)) % 2 ? "#9a8ee6" : "#8b7ede"))
    + rect(182, 160, 36, 36, "#ffffff", 8) + each([[191, 169], [209, 169], [200, 178], [191, 187], [209, 187]], (x, y) => disc(x, y, 3.4, "#6d4bd8")),

  // the drawing floor stays dark; only its corners are dressed for a festival
  rangoli: () => each([[-6, 8, 132, 30], [268, 30, 406, 8]], (x1, y1, x2, y2) => line(`M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.max(y1, y2) + 34} ${x2} ${y2}`, "#4f9a52", 2)
      + range(9, (i) => { const t = (i + .5) / 9, mx = (x1 + x2) / 2, my = Math.max(y1, y2) + 34; const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2; return disc(x.toFixed(1), y.toFixed(1), 6.5, i % 2 ? "#ffc233" : "#ff8a1f"); }))
    + each([76, 324], (x) => disc(x, 254, 20, "#ffb627", 'opacity=".22"') + shape(`M${x} 238q8 10 0 20q-8-10 0-20Z`, "#ffd23f") + shape(`M${x - 22} 262h44q-4 18-22 18t-22-18Z`, "#d2703f") + line(`M${x - 22} 262h44`, "#f0a35f", 3))
    + each([[108, 282, 20], [128, 270, -30], [292, 282, -20], [272, 270, 30], [58, 286, 60], [342, 286, -60]], (x, y, turn) => oval(x, y, 8, 3.8, "#ff70a6", turn)),

  // on the map, the whole rangoli
  rangoliMap: () => sky("#ffd9a0") + rect(0, 150, 400, 150, "#e2906b")
    + range(9, (i) => line(`M${i * 52 - 8} 300L${i * 40 + 40} 150`, "#d27f5b", 2))
    + each([[-6, 40, 132, 62], [268, 62, 406, 40]], (x1, y1, x2, y2) => line(`M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.max(y1, y2) + 34} ${x2} ${y2}`, "#4f9a52", 2)
      + range(9, (i) => { const t = (i + .5) / 9, mx = (x1 + x2) / 2, my = Math.max(y1, y2) + 34; const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2; return disc(x.toFixed(1), y.toFixed(1), 7, i % 2 ? "#ffc233" : "#ff8a1f"); }))
    + `<g transform="translate(200 142) scale(1 .62)">`
    + disc(0, 0, 100, "#fff4e0")
    + range(16, (i) => `<g transform="rotate(${i * 22.5})">${oval(0, -78, 13, 24, i % 2 ? "#ff70a6" : "#b388ff")}</g>`)
    + disc(0, 0, 62, "#ffd23f") + range(12, (i) => disc((52 * Math.cos(i * Math.PI / 6)).toFixed(1), (52 * Math.sin(i * Math.PI / 6)).toFixed(1), 6, "#ff5d62"))
    + range(8, (i) => `<g transform="rotate(${i * 45})">${oval(0, -26, 11, 20, i % 2 ? "#3ddc84" : "#ff8a1f")}</g>`)
    + disc(0, 0, 14, "#4cc9f0") + disc(0, 0, 6, "#fff")
    + `</g>`
    + each([76, 324], (x) => disc(x, 176, 20, "#ffb627", 'opacity=".25"') + shape(`M${x} 160q8 10 0 20q-8-10 0-20Z`, "#ffd23f") + shape(`M${x - 22} 184h44q-4 18-22 18t-22-18Z`, "#a8502f") + line(`M${x - 22} 184h44`, "#f0a35f", 3)),

  // the Animal Band's own stage
  band: () => rect(0, 0, 400, 300, "#6b4aa8") + shape("M70 -10L150 300H30Z", "#ffffff", 'opacity=".08"') + shape("M330 -10L250 300H370Z", "#ffffff", 'opacity=".08"')
    + range(5, (i) => disc(i * 100 + 4, 4, 58, "#d9465f"))
    + shape("M0 0H46C38 90 52 170 34 232H0Z", "#c23a53") + shape("M400 0H354C362 90 348 170 366 232H400Z", "#c23a53") + line("M16 20C10 100 24 170 10 226M384 20C390 100 376 170 390 226", "#a52c44", 6)
    + line("M46 56Q200 96 354 56", "#3b2a66", 1.5) + range(11, (i) => { const t = (i + .5) / 11; return disc((46 + t * 308).toFixed(1), (56 + 2 * t * (1 - t) * 40 + 5).toFixed(1), 4.5, ["#ffe27a", "#ff8fa3", "#7be0a3", "#7ad7ff"][i % 4]); })
    + rect(0, 214, 400, 86, "#c98d4f") + line("M0 214h400", "#e8b375", 6) + line("M0 244h400M0 274h400M90 214v30M250 214v30M160 244v30M330 244v30", "#b0763a", 2),
};

/** The picture of a world as SVG, or "" where there is a painting instead (the beach). */
export function scene(id, keep = "xMidYMax") {
  const draw = SCENES[id];
  // the band's curtains belong at the edges, however wide the stage is
  const fit = id === "band" ? "none" : `${keep} slice`;
  return draw ? `<svg viewBox="0 0 400 300" preserveAspectRatio="${fit}" aria-hidden="true" focusable="false">${draw()}</svg>` : "";
}
