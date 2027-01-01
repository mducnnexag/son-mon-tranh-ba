import { render } from "preact";
import { boot } from "./client.ts";
import { mountScenes } from "./render/index.ts";
import "./styles.css";
import { App } from "./ui/App.tsx";
import { startSound } from "./ui/sound.ts";

mountScenes(document.querySelector<HTMLCanvasElement>("#world")!);
render(<App />, document.querySelector("#ui")!);
startSound();
void boot();
