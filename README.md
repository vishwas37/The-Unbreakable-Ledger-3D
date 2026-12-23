![The Unbreakable Ledger 3D — Nava-Sima, Sector 4 at 23:15 IST](docs/nava-sima-banner.svg)

<p align="center">
  <strong>ಯಾರೂ ಇಲ್ಲದ ರಸ್ತೆಯಲ್ಲಿ ದೀಪ ಯಾಕೆ ಹೊತ್ತಿತು?</strong><br>
  <em>Why did the light come on if the road was empty?</em>
</p>

<p align="center">
  <a href="#play">Play locally</a>　 ◦　 <a href="#controls">Controls</a>　 ◦　 <a href="#case-file">Case file</a>　 ◦　 <a href="#development">Development</a>
</p>

---

## 23:15 IST　/　The last sighting

Ananya is missing. The only witness on this stretch of the Harohalli–Bidadi road is a streetlamp.

It draws **40 watts** in the rain. Walk beneath it and the amber light snaps white. **110 watts.** Step back into the dark and watch the meter fall.

Now look down the road. Another lamp just turned white.

**The Unbreakable Ledger 3D** is a third-person stealth thriller set on the outskirts of a near-future Bengaluru. You play **Kavya**, a policy auditor with a torch and access to the municipal power grid. At 09:00, the city signs a sovereign bond. Somewhere along the blue tin fence is a record that could stop the signing.

![Gameplay in Sector 4. Kavya approaches Node 412 on wet asphalt, with the Kannada objective and patrol headlights visible.](docs/sector-4.png)

<p align="center"><sub>IN-GAME CAPTURE　 /　 ನವಸೀಮೆ · ವಲಯ ೪　 /　 SAKSHI 18 OF 42</sub></p>

## Play

Use **Node.js 22.12+** and a desktop browser with WebGL 2. Headphones help you hear Nair’s SUV approaching through the rain.

```bash
git clone https://github.com/vishwas37/The-Unbreakable-Ledger-3D.git
cd The-Unbreakable-Ledger-3D
npx --yes bun@1.5.0 install --frozen-lockfile
npm run dev
```

Open [localhost:3000](http://localhost:3000) and press **Enter**. On a second run, [skip the title screen](http://localhost:3000/?autostart=1).

> **First move**　Follow the blue fence east. When the RF signal drops, watch the headlights. A waist-high barrier only protects you if you crouch.

## Controls

| Action | Input |
| --- | --- |
| Move · look around | <kbd>WASD</kbd> or arrow keys · mouse or click and drag |
| Sprint · crouch | Hold <kbd>Shift</kbd> · hold <kbd>C</kbd> or <kbd>Left Ctrl</kbd> |
| Toggle torch · reveal buried power lines | <kbd>F</kbd> · <kbd>Tab</kbd> for Audit Vision |
| Inspect or interact · smash scanner | <kbd>E</kbd> · <kbd>Space</kbd> during lockdown |
| Read the Sakshi escrow terminal | <kbd>T</kbd> |
| Pause · release mouse | <kbd>P</kbd> · <kbd>Esc</kbd> |
| Mute · restart immediately | <kbd>M</kbd> · <kbd>R</kbd> |

## Case file

> **SECTOR 04　 /　 MUNICIPAL POWER AUDIT**<br>
> Last known location　 Node 412<br>
> Physical evidence　　 A thumbprint on wet glass<br>
> Outstanding votes　　 Four

<details>
<summary><strong>Break the seal</strong> · Full route, timers and ending spoilers</summary>

### 01　/　Node 412

Inspect the smear with **E**. The panic bar starts a **90-second lockdown**. Stay close and hit **Space** to break the quartz scanner.

### 02　/　Service Spine 7

Follow the **110 W** feeder north to Plot 9-E. Audit Vision reveals the buried conduit and the jammer’s radius. Keep the blue hoarding between you and the patrol.

### 03　/　The pump house

The purge starts at **44%** and climbs by **1.15 percentage points per second**. You have just under **49 seconds**. Reach the rack and press **E** to pull the orange UPS cable. Press **E** again to extract the NVMe sled.

### 04　/　Clause 11(c)

The Sakshi ledger has 18 breach votes. The sled carries the four rural trustee keys needed to lock the record.

| Node | District | Key fingerprint |
| ---: | --- | --- |
| 19 | Tumakuru | `0x7C4E..A912` |
| 24 | Mandya | `0x3B10..F8D4` |
| 31 | Kolar | `0xD2A9..11CE` |
| 37 | Chikkaballapur | `0x88F1..40B7` |

**22 / 42　·　CRIMSON LOCK**<br>
Look up at the ledger wall on Vidhana Soudha.

</details>

## Development

Three.js renders the corridor. React handles the bilingual HUD, and Web Audio synthesizes the rain, engine hum and breaking glass. The [Kannada typeface](public/fonts/Noto-LICENSE.txt) ships with the game.

```bash
node --import tsx --test src/game/*.test.ts
npm run lint
npm run build
npm run preview
```

<details>
<summary><strong>Inside the engine</strong> · Where to start editing</summary>

| To change… | Start here |
| --- | --- |
| Camera, movement and interactions | [GameEngine.ts](src/game/GameEngine.ts) · [collision.ts](src/game/collision.ts) |
| Kavya’s stride, the patrol and the scanner | [entities.ts](src/game/entities.ts) |
| Street layout, wet asphalt and Kannada signs | [WorldBuilder.ts](src/game/WorldBuilder.ts) · [textures.ts](src/game/textures.ts) |
| Lamp response, rain and sound | [StreetLamp.ts](src/game/StreetLamp.ts) · [RainSystem.ts](src/game/RainSystem.ts) · [AudioEngine.ts](src/game/AudioEngine.ts) |
| Timers, trustee votes and escrow logs | [rules.ts](src/game/rules.ts) |
| Bilingual objectives and warnings | [GameHUD.tsx](src/components/GameHUD.tsx) |

</details>

---

<p align="center"><sub>23:15:07　 /　 SECTOR 04　 /　 LAMP DRAW</sub><br><strong>40 W　 ·　 40 W　 ·　 40 W　 ·　 110 W</strong></p>
