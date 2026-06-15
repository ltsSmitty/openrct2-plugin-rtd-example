import { mainWindow } from "./ui/window";
import { Model } from "./viewModels/model";

function openWindow(model: Model): void {
	mainWindow(model).open();
}

export function startup(): void {
	if (typeof ui !== "undefined") {
		const model = new Model();
		ui.registerMenuItem("Ride Type Descriptor Inspector", () => openWindow(model));
	}
}
