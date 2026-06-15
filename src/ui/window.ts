import {
	button,
	dropdown,
	groupbox,
	horizontal,
	label,
	listview,
	type WindowTemplate,
	window,
} from "openrct2-flexui";
import type { DetailMode, Model } from "../viewModels/model";

const title = "Ride Type Descriptor Inspector";

const DetailModeItems = [
	"Standard pieces",
	"Extra pieces",
	"Track groups",
	"Picked piece",
];

export const mainWindow = (model: Model): WindowTemplate => {
	return window({
		title,
		width: 430,
		height: 310,
		content: [
			groupbox({
				text: "Ride",
				height: 58,
				spacing: 2,
				content: [
					horizontal({
						height: 16,
						spacing: 6,
						content: [
							label({
								width: "1w",
								height: 14,
								text: model.rideSummary,
							}),
							button({
								width: 75,
								height: 14,
								text: "Pick Ride",
								disabled: model.isUnsupported,
								tooltip: "Use the picker cursor to select a ride.",
								onClick: () => {
									model.startPicker();
								},
							}),
						],
					}),
					label({
						height: 14,
						text: model.statusMessage,
						colour: "grey",
					}),
				],
			}),
			groupbox({
				text: "Descriptor",
				content: [
					label({
						text: model.descriptorSummary,
					}),
					label({
						text: model.startSegmentSummary,
					}),
					label({
						text: model.capabilitySummary,
					}),
				],
			}),
			groupbox({
				text: "Details",
				content: [
					dropdown({
						items: DetailModeItems,
						selectedIndex: model.detailMode,
						onChange: (index) => {
							model.setDetailMode(index as DetailMode);
						},
					}),
					listview({
						height: 105,
						columns: [
							{ header: "Name", width: "2w", canSort: true },
							{ header: "Type", width: 36, canSort: true },
							{ header: "Group", width: 42, canSort: true },
							{ header: "Len", width: 32, canSort: true },
							{ header: "Notes", width: "2w" },
						],
						items: model.detailRows,
						scrollbars: "vertical",
						isStriped: true,
					}),
				],
			}),
			label({
				text: "plugin by ltsSmitty",
				alignment: "centred",
				disabled: true,
			}),
		],
	});
};
