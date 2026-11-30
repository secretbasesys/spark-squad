"""스파크 스쿼드 — 픽셀 아트 생성 (크로마키 #00FF00)."""
import subprocess, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ROOT, "assets_raw")
os.makedirs(RAW, exist_ok=True)

PIX = ("16-bit pixel art, crisp chunky pixels, hard edges, limited palette, "
       "chunky dark navy outline, SNES and Game Boy Advance tactical RPG sprite style, "
       "no anti-aliasing, no text, no letters, no watermark, no drop shadow")
CHROMA = ", isolated on pure flat chroma key green background (#00FF00), full body, centered"

JOBS = [
 # ---------------- 분대 (아군) ----------------
 ("u_ram",
  "friendly mech unit sprite, squat heavy armored maintenance robot with a wide round amber gold shoulder pauldron, "
  "thick hydraulic arms and a big flat shield plate on the left arm, glowing amber visor slit, navy blue steel body with "
  "gold rivets, standing three-quarter view facing right, cute but sturdy proportions, " + PIX + CHROMA),
 ("u_hook",
  "friendly mech unit sprite, slender teal blue utility robot with a long crane arm and a magnetic grappling hook head, "
  "thin legs, single cyan glowing eye, rope coil on the back, standing three-quarter view facing right, "
  + PIX + CHROMA),
 ("u_swap",
  "friendly mech unit sprite, floating violet purple drone robot with a round core and two open ring halos around it, "
  "no legs, small thruster jets underneath, magenta glowing single eye, teleport sparkle motes, facing right, "
  + PIX + CHROMA),
 ("u_pin",
  "friendly mech unit sprite, compact white and mint green support robot with two delicate tool arms, a round medical cross emblem "
  "on its chest plate, small wheeled base, soft green glowing eye, facing right, cute sturdy proportions, " + PIX + CHROMA),
 ("u_nova",
  "friendly mech unit sprite, compact yellow and red jump jet robot with two large shoulder thrusters and spring loaded legs, "
  "orange glowing visor, small antenna, crouched ready to leap, facing right, " + PIX + CHROMA),
 # ---------------- 적: 초원 섹터 ----------------
 ("e_needler",
  "hostile scrap insect machine sprite, beetle-like rusted copper body with a long needle cannon for a head, "
  "four thin legs, green glowing eye, facing right, menacing, " + PIX + CHROMA),
 ("e_slammer",
  "hostile scrap machine sprite, bulky grey rock golem torso made of scrap plates with two huge flat crushing fists, "
  "small head with red eye, stubby legs, facing right, menacing, " + PIX + CHROMA),
 ("e_charger",
  "hostile scrap beast machine sprite, four legged rust red quadruped with a big drill horn on its head, "
  "steam vents on the back, yellow glowing eyes, charging stance, facing right, " + PIX + CHROMA),
 # ---------------- 적: 화산 섹터 ----------------
 ("e_spawner",
  "hostile scrap machine sprite, hovering pale green sac creature with a cracked egg shell belly glowing hot orange, "
  "three thin tendrils hanging, one big eye on top, facing right, " + PIX + CHROMA),
 ("e_beam",
  "hostile scrap machine sprite, floating dark violet eye orb with three metal petals around it and a lens focusing a "
  "thin crimson beam, small hovering fins, facing right, " + PIX + CHROMA),
 ("e_shield",
  "hostile scrap machine soldier sprite, armored grey and brass humanoid robot holding a tall tower shield with a "
  "glowing blue barrier strip, glowing red eye slit, facing right, " + PIX + CHROMA),
 # ---------------- 적: 빙하 섹터 ----------------
 ("e_reaver",
  "hostile scrap machine sprite, tall thin ice blue reaper robot with two long scythe blade arms, hooded head with "
  "cyan eye, frost mist around feet, facing right, " + PIX + CHROMA),
 ("e_drone",
  "hostile scrap machine sprite, small aggressive flying drone with two rotor rings, ice white and steel blue body, "
  "red camera eye, hanging claw, facing right, " + PIX + CHROMA),
 ("e_welder",
  "hostile scrap machine sprite, squat orange furnace robot with a welding torch arm spitting sparks, "
  "chimney on its back smoking, heavy treads, facing right, " + PIX + CHROMA),
 # ---------------- 보스 ----------------
 ("b_thorn",
  "boss sprite, huge overgrown scrap machine, a walking thorn vine colossus with a rusted tractor head, "
  "six long vine tendrils ending in spikes, moss and flowers growing on it, red core eye, facing front, imposing, "
  "pixel art boss sprite 64x64 upscaled feel, " + PIX + CHROMA),
 ("b_forge",
  "boss sprite, huge molten forge colossus made of black iron and lava cracks, a furnace chest wide open with white hot "
  "core, two massive piston arms, chimney crown, facing front, imposing, " + PIX + CHROMA),
 ("b_frost",
  "boss sprite, huge frost titan made of pale blue glacier ice and steel frame, icicle crown, frozen cannon arm, "
  "glowing white blue core in chest, facing front, imposing, " + PIX + CHROMA),
 # ---------------- 건물/지형 ----------------
 ("obj_core",
  "friendly objective building sprite, a small power core generator on a metal base: hexagonal navy steel housing with a "
  "bright cyan white energy crystal floating in the middle, amber warning stripes, cables, front view, " + PIX + CHROMA),
 ("t_grass",
  "seamless top-down pixel texture tile of dry green meadow ground with tiny yellow flowers and small stones, "
  "16-bit tactical game terrain, perfectly square, tiling, flat lighting, " + PIX + ", no border, no background objects"),
 ("t_lava",
  "seamless top-down pixel texture tile of glowing orange lava cracks over black basalt rock, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("t_ice",
  "seamless top-down pixel texture tile of pale blue cracked glacier ice with white frost lines, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("t_metal",
  "seamless top-down pixel texture tile of dark navy steel floor plates with rivets and amber hazard stripe corner, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("t_water",
  "seamless top-down pixel texture tile of deep teal water with small pixel wave highlights, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 # ---------------- 배경 ----------------
 ("bg_title",
  "wide pixel art key art scene, 16-bit tactical game title screen: a squad of four small friendly mech robots "
  "(amber shield one, teal crane one, violet floating one, yellow jet one) standing on a ruined green plain at dusk, "
  "defending a glowing cyan power core generator, distant broken city towers, rusted scrap insect machines approaching, "
  "dark navy sky with amber sunset clouds and floating embers, dramatic composition with empty dark space at the top "
  "for a logo, " + PIX + ", no text, no letters"),
 ("bg_field",
  "wide pixel art battle background, 16-bit: ruined overgrown power station valley with broken pylons and vines, "
  "distant mountains, dark navy blue dusk sky, subtle haze, empty middle area, " + PIX + ", no text, no characters"),
 ("bg_volcano",
  "wide pixel art battle background, 16-bit: volcanic forge canyon with rivers of orange lava, black basalt cliffs, "
  "smoke clouds, dark red sky, empty middle area, " + PIX + ", no text, no characters"),
 ("p_barrel",
  "prop sprite, a rusty explosive barrel with orange hazard stripes, a glowing warning light on top, dents and rivets, "
  "front view, " + PIX + CHROMA),
 ("e_buster",
  "hostile scrap machine sprite, a round spiky bomb drone with a single red eye, cracks glowing orange, "
  "four small legs tucked under a bloated body, facing right, " + PIX + CHROMA),
 ("t_wall",
  "seamless top-down pixel texture tile of a ruined navy blue concrete wall block from above, cracked plates and rebar, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("t_chasm",
  "seamless top-down pixel texture tile of a deep black rock chasm abyss from above, jagged cliff edges, faint violet glow deep below, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("t_crack",
  "seamless top-down pixel texture tile of dry cracked ground with glowing orange fissures from above, "
  "16-bit tactical game terrain, square, tiling, no border, " + PIX),
 ("bg_glacier",
  "wide pixel art battle background, 16-bit: frozen ruined city under aurora, glacier walls and snow drifts, "
  "teal and pale blue palette, distant frozen towers, empty middle area, " + PIX + ", no text, no characters"),
 # ---------------- v1.9 추가: 6번째 파일럿 · 신규 적 ----------------
 ("u_volt",
  "friendly mech unit sprite, compact electric blue and white shock trooper robot with a small tesla coil on its back, "
  "two pronged stun baton arms crackling with violet lightning arcs, single glowing violet visor, "
  "thin agile legs, standing three-quarter view facing right, cute but sturdy proportions, " + PIX + CHROMA),
 ("e_sniper",
  "hostile scrap machine sniper sprite, tall thin tripod marksman robot with a very long rifle barrel, "
  "one yellow telescopic lens eye, weathered steel and copper plating, facing right, menacing, " + PIX + CHROMA),
 ("e_swarmer",
  "hostile scrap machine swarm sprite, small low six legged copper beetle robot with glowing red eyes and a tiny circular saw jaw, "
  "antenna wires on the back, facing right, " + PIX + CHROMA),
 ("e_turret",
  "hostile scrap machine turret sprite, heavy armored dome turret bolted on a square base, two short cannon barrels, "
  "thick blue steel face plate, red lens eye, front view, " + PIX + CHROMA),
 ("e_leech",
  "hostile scrap machine parasite sprite, floating lamprey drainer robot with a circular toothed mouth, ribbed tube body, "
  "glowing blue siphoning veins and small fins, facing right, " + PIX + CHROMA),
 ("e_stalker",
  "hostile scrap machine stalker sprite, sleek quadruped hunter robot with a long flexible neck, one red eye and two blade forelegs, "
  "dark gunmetal and warning yellow stripes, crouched stalking pose, facing right, " + PIX + CHROMA),
 # ---------------- v2.3 추가: 궤도 정거장 ----------------
 ("b_eater",
  "boss sprite, colossal core eating machine, floating pitch black sphere wrapped in orbiting cables and shattered reactor plating, "
  "one huge glowing pale blue eye, long energy siphon tendrils reaching out, cracked white hot seams, front view, imposing, " + PIX + CHROMA),
 # ---------------- v2.12 추가: 7번째 파일럿 블레이즈 ----------------
 ("u_blaze",
  "friendly mech unit sprite, compact fire-themed tactical robot with a heavy furnace backpack venting orange flame, "
  "glowing ember orange visor slit, heat-proof dark charcoal and rusty red plating with brass pipes, one arm a wide flame nozzle, "
  "short sturdy legs, standing three-quarter view facing right, cute but sturdy proportions, " + PIX + CHROMA),
 # ---------------- v2.15 추가: 심연 발전로 ----------------
 ("t_conduit",
  "16-bit tactical game terrain, square tile, tiling seamless: conductive steel floor plate with etched circuit "
  "traces glowing faint cyan, rivets on corners, dark blue-grey metal, top-down view, " + PIX),
 ("t_steam",
  "16-bit tactical game terrain, square tile, tiling seamless: broken steam vent grate with hot white steam leaking, "
  "rusty iron grid bars, dark gap below, top-down view, " + PIX),
 ("bg_ending",
  "wide pixel art scene, 16-bit: dawn breaking over a revived retro-futuristic city, power lines and pylons lit with warm "
  "amber light, distant core tower glowing, birds, soft gradient sky from deep navy to gold, hopeful mood, " + PIX + ", no text"),
 ("bg_abyss",
  "wide pixel art battle background, 16-bit: flooded underground generator hall, dark teal water channels, "
  "rusted pipes and broken turbine housings, glowing cyan conduits along the walls, distant stone archways, "
  "wet reflective floor, empty middle area, " + PIX + ", no text, no characters"),
 ("b_abyss",
  "boss sprite, colossal drowned gate warden machine, hulking rusted iron frame with a flooded glass core heart "
  "glowing cyan, two massive sluice-gate arms, chains and barnacles, deep teal palette, front view, imposing, " + PIX + CHROMA),
 ("e_smog",
  "hostile scrap machine sprite, bloated smokestack creature venting thick grey-green smoke from three rusty pipes, "
  "boiler body with rivets, one dim orange eye, facing right, menacing, " + PIX + CHROMA),
 ("e_shard",
  "hostile scrap machine sprite, small fast shard bug with glass blade legs and a cracked mirror shell, "
  "electric blue glints, low crouched sprint pose, facing right, " + PIX + CHROMA),
 ("e_warden",
  "hostile scrap machine sprite, heavy iron sluice-guard robot with a thick water-rusted shield plate and a hooked "
  "pipe mace, glowing teal eye slit, dripping water, facing right, menacing, " + PIX + CHROMA),
 ("bg_orbit",
  "wide pixel art battle background, 16-bit: ruined orbital space station interior, giant cracked circular viewport showing a blue planet and stars, "
  "floating debris, steel catwalks and red warning lights, dark teal palette, empty middle area, " + PIX + ", no text, no characters"),
]

only = sys.argv[1:]
for name, prompt in JOBS:
    if only and name not in only:
        continue
    out = os.path.join(RAW, name + ".png")
    if os.path.exists(out) and os.path.getsize(out) > 20000:
        print("skip", name, flush=True)
        continue
    print("gen", name, flush=True)
    r = subprocess.run(["images", prompt, "--out", out], capture_output=True, text=True)
    print(name, r.returncode, (r.stdout or "")[-300:], (r.stderr or "")[-300:], flush=True)
print("DONE", flush=True)
