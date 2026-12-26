# North Pool Express

Drive a steam train across a frozen lake, share cocoa with the passengers and build a flying toy for Christmas morning. A family game by **Game Changers AI**.

[Play in your browser](https://north-pool-express.will499460.chatgpt.site/) · [Download the game ZIP](https://github.com/lnxgod/north-pool-express-game/releases/latest/download/North-Pool-Express.zip) · [See how we made it](https://gamechangersai.org/assets/education/workshops/north-pool-express.html)

![The last carriage races a crack across the frozen lake](docs/ice-crossing.webp)

## Play

Choose **Play the game** to make the decisions or **Watch autoplay** for a hands-free ride. You can take over during the story. For the lake, go to Chapter 5 in the full journey. Keyboard, touch and standard gamepads are supported. See [How to Play](How%20to%20Play.txt) for controls, challenges and accessibility options.

For offline play, download the game ZIP above, extract it and open `index.html`. It includes the music, art and voices. Use a modern browser with WebGL 2 and hardware acceleration. Click or tap inside the game to unlock audio. Saved progress and scores stay in the browser when local storage is available.

## How the lake works

V14 brings the V13 ice playtest into the public game. In [crossing.js](crossing.js) the train samples the ice under the wheels. [ride.js](ride.js) uses that load to reveal hairline cracks, tip slabs into the lake and throw spray into the air. [ice-engine.js](ice-engine.js) shapes the wheel steam as the driver opens the throttle. Listen for two different warning cracks and a heavier splash in [the build log](https://gamechangersai.org/assets/education/workshops/north-pool-express.html#v14).

## Run the source

Open the repository’s `index.html` or serve its folder with a static web server. Everything the game uses is local. For example, run `python3 -m http.server 8080 --bind 127.0.0.1` here and visit [localhost](http://127.0.0.1:8080/).

Node.js and npm can run these commands without installing packages.

| Command | Result |
| --- | --- |
| `npm test` | Checks the mainline, bell, ice crossing, guided ride and analog controls |
| `npm run build` | Creates the standalone file `North Pool Express.html` |
| `npm run share` | Creates the standalone file and a ZIP with the player guide. Requires zip and unzip |

## Credits

The [player guide](How%20to%20Play.txt) lists the family credits. Meshy provided the character models. ElevenLabs and OpenAI Sound provided recorded voices. OpenAI Sound also supplied effects and recorded music. See the [arrangement notes](production/v12/carols.md) for the historical carol scores.

Three.js and the Cinzel, Cormorant Garamond and Manrope fonts include their licenses in [vendor](vendor/). The repository shares the playable game and its source for study. It does not grant a separate license to reuse the branding, artwork, recordings or character models.

This is an independent family tribute with its own characters and artwork. It is unaffiliated with the film or its creators.
