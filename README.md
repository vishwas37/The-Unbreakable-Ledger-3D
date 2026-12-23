![The Unbreakable Ledger • A 3D stealth thriller set in Nava-Sima](docs/material/cover.svg)

<p align="center">
  <a href="#play-locally"><img src="docs/material/play.svg" width="29%" alt="Play locally"></a>&nbsp;
  <a href="#controls"><img src="docs/material/controls.svg" width="29%" alt="Controls"></a>&nbsp;
  <a href="#development"><img src="docs/material/develop.svg" width="29%" alt="Develop"></a>
</p>

<h2 align="center">ನವಸೀಮೆ · The city sees you</h2>

Ananya has disappeared. On a deserted road outside Bengaluru, a streetlight turns white. Someone just walked under it.

In **The Unbreakable Ledger**, you play Kavya, a policy auditor who can read the city’s power grid. Follow the lights to find out what happened to Ananya. Keep an eye on the road behind you. The same lights can give you away.

![Kavya on the rain-soaked boulevard in Sector 4, with a Kannada objective and Node 412 ahead](docs/sector-4.png)

<p align="center"><sub>Harohalli–Bidadi corridor · In-game capture</sub></p>

## Read the street

![Streetlights rise from 40 to 110 watts, the patrol carries an RF jammer, and the ledger needs 22 of 42 votes](docs/material/signals.svg)

**Watch the light.** Amber means the lamp is idle. Step underneath and the power draw jumps. Press **Tab** to see where the buried lines lead.

**Listen for the engine.** A falling signal means Nair’s patrol is close. Duck behind a concrete barrier before the headlights sweep across you.

**Find the missing votes.** Eighteen institutions are ready to expose the breach. Four more can lock the evidence into the Sakshi ledger before the morning bond signing. Open the terminal with **T** to track the investigation.

## Play locally

You’ll need Node.js 22.12 or newer, a keyboard and mouse, and a browser with WebGL 2. The game runs locally without an API key.

```bash
git clone https://github.com/vishwas37/The-Unbreakable-Ledger-3D.git
cd The-Unbreakable-Ledger-3D
npx --yes bun@1.5.0 install --frozen-lockfile
npm run dev
```

Open [the title screen](http://localhost:3000) and press <kbd>Enter</kbd>, or [jump straight into Sector 4](http://localhost:3000/?autostart=1).

## Controls

| Move through the city | Input |
| --- | --- |
| Walk and turn the camera | <kbd>WASD</kbd> or arrow keys · mouse or drag |
| Sprint or crouch | Hold <kbd>Shift</kbd> or <kbd>C</kbd> |
| Switch on the torch | <kbd>F</kbd> |
| Toggle Audit Vision | <kbd>Tab</kbd> |
| Inspect or interact | <kbd>E</kbd> |
| Smash the scanner | <kbd>Space</kbd> |
| Open the escrow terminal | <kbd>T</kbd> |
| Pause, mute or restart | <kbd>P</kbd> · <kbd>M</kbd> · <kbd>R</kbd> |

<details>
<summary><strong>Stuck at Node 412?</strong>　Mission walkthrough · spoilers</summary>

1. **Node 412** — Inspect the thumbprint with **E**. Stay beside the kiosk and press **Space** before the 90-second lockdown ends.
2. **Service Spine 7** — Follow the 110 W line north. Use the blue fencing to break the patrol’s line of sight.
3. **Plot 9-E** — The purge starts at 44%. You have about 49 seconds to reach the rack and pull the orange UPS cable with **E**.
4. **Sakshi** — Press **E** again to retrieve the NVMe sled. The trustee keys from Tumakuru, Mandya, Kolar and Chikkaballapur bring the vote to 22. Look up at Vidhana Soudha.

</details>

## Development

Three.js draws the city, React handles the bilingual HUD, and Web Audio synthesizes the rain and patrol sounds. The Kannada lettering uses [Noto Sans Kannada](public/fonts/Noto-LICENSE.txt).

```bash
node --import tsx --test src/game/*.test.ts
npm run lint
npm run build
npm run preview
```

<details>
<summary><strong>Explore the source</strong>　Rendering, movement and game rules</summary>

| System | Source |
| --- | --- |
| Movement and camera | [Game engine](src/game/GameEngine.ts) · [Collision](src/game/collision.ts) |
| Streets and weather | [World](src/game/WorldBuilder.ts) · [Textures](src/game/textures.ts) · [Rain](src/game/RainSystem.ts) |
| Patrol and surveillance | [Entities](src/game/entities.ts) · [Streetlights](src/game/StreetLamp.ts) |
| Story and interface | [Rules](src/game/rules.ts) · [HUD](src/components/GameHUD.tsx) · [Sound](src/game/AudioEngine.ts) |

</details>

<p align="center"><a href="#read-the-street">↑　Back to Sector 4</a></p>
