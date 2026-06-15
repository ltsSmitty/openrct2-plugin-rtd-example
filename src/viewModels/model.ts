import { store, type WritableStore } from "openrct2-flexui";

const TOOL_ID = "ride-type-descriptor-inspector-picker";

export enum DetailMode {
	StandardPieces,
	ExtraPieces,
	TrackGroups,
	PickedPiece,
}

type Selection = {
	ride: Ride;
	descriptor: RideTypeDescriptor;
	trackElement: TrackElement;
};

type SegmentSet = "standard" | "extra" | "not listed";

export class Model {
	statusMessage = store("Pick a ride to inspect.");
	rideSummary = store("No ride selected");
	descriptorSummary = store("Descriptor: none");
	startSegmentSummary = store("Start segment: none");
	capabilitySummary = store("Standard: 0 | Extra: 0 | Groups: 0 + 0");
	detailMode = store<DetailMode>(DetailMode.StandardPieces);
	detailRows: WritableStore<string[][]> = store<string[][]>([
		["No ride selected", "", "", "", ""],
	]);
	isUnsupported = store(false);

	private selection: Selection | null = null;

	constructor() {
		if (!this.isDescriptorApiAvailable()) {
			this.isUnsupported.set(true);
			this.statusMessage.set(
				"This OpenRCT2 build does not expose context.getRideTypeDescriptor yet.",
			);
		}
	}

	startPicker(): void {
		if (!this.isDescriptorApiAvailable()) {
			this.isUnsupported.set(true);
			this.statusMessage.set(
				"This OpenRCT2 build does not expose context.getRideTypeDescriptor yet.",
			);
			return;
		}

		this.statusMessage.set("Click a ride track piece with the picker.");
		ui.activateTool({
			id: TOOL_ID,
			cursor: "picker",
			filter: ["ride"],
			onDown: (e) => {
				if (this.selectFromToolEvent(e) && ui.tool && ui.tool.id === TOOL_ID) {
					ui.tool.cancel();
				}
			},
			onFinish: () => {
				if (!this.selection) {
					this.statusMessage.set("Picker closed. Pick a ride to inspect it.");
				}
			},
		});
	}

	setDetailMode(mode: DetailMode): void {
		this.detailMode.set(mode);
		this.refreshDetailRows();
	}

	private selectFromToolEvent(e: ToolEventArgs): boolean {
		if (!e.mapCoords) {
			this.statusMessage.set("No ride tile was selected.");
			return false;
		}

		const tile = map.getTile(
			Math.floor(e.mapCoords.x / 32),
			Math.floor(e.mapCoords.y / 32),
		);
		const element =
			(e.tileElementIndex !== undefined
				? this.getTrackElementAt(tile, e.tileElementIndex)
				: null) || this.getFirstTrackElement(tile);
		if (!element) {
			this.statusMessage.set("That selection is not a track element.");
			return false;
		}

		const ride = map.getRide(element.ride);
		if (!ride) {
			this.statusMessage.set("Could not find the ride for that track element.");
			return false;
		}

		const descriptor = context.getRideTypeDescriptor(ride.type);
		if (!descriptor) {
			this.statusMessage.set(
				"No ride type descriptor was returned for ride type " + ride.type + ".",
			);
			return false;
		}

		this.selection = {
			ride,
			descriptor,
			trackElement: element,
		};
		this.refreshSummaries();
		this.refreshDetailRows();
		this.statusMessage.set("Inspecting " + ride.name + ".");
		return true;
	}

	private getTrackElementAt(
		tile: Tile,
		tileElementIndex: number,
	): TrackElement | null {
		if (tileElementIndex < 0 || tileElementIndex >= tile.numElements) {
			return null;
		}

		const element = tile.getElement(tileElementIndex);
		if (!element || element.type !== "track") {
			return null;
		}
		return element;
	}

	private getFirstTrackElement(tile: Tile): TrackElement | null {
		for (let i = 0; i < tile.numElements; i++) {
			const element = tile.getElement(i);
			if (element && element.type === "track") {
				return element;
			}
		}
		return null;
	}

	private refreshSummaries(): void {
		if (!this.selection) {
			this.rideSummary.set("No ride selected");
			this.descriptorSummary.set("Descriptor: none");
			this.startSegmentSummary.set("Start segment: none");
			this.capabilitySummary.set("Standard: 0 | Extra: 0 | Groups: 0 + 0");
			return;
		}

		const ride = this.selection.ride;
		const descriptor = this.selection.descriptor;
		this.rideSummary.set(
			ride.name + " (#" + ride.id + ") | ride type " + ride.type,
		);
		this.descriptorSummary.set(
			descriptor.name +
				" | " +
				descriptor.category +
				" | type " +
				descriptor.rideType,
		);
		this.startSegmentSummary.set(
			"Start segment: " +
				this.formatNullableSegment(descriptor.startTrackSegment),
		);
		this.capabilitySummary.set(this.formatDescriptorSummary(descriptor));
	}

	private refreshDetailRows(): void {
		if (!this.selection) {
			this.detailRows.set([["No ride selected", "", "", "", ""]]);
			return;
		}

		const descriptor = this.selection.descriptor;
		const mode = this.detailMode.get();
		if (mode === DetailMode.StandardPieces) {
			this.detailRows.set(this.segmentRows(descriptor.standardTrackSegments));
		} else if (mode === DetailMode.ExtraPieces) {
			this.detailRows.set(this.segmentRows(descriptor.extraTrackSegments));
		} else if (mode === DetailMode.TrackGroups) {
			this.detailRows.set(this.trackGroupRows(descriptor));
		} else {
			this.detailRows.set(this.pickedPieceRows());
		}
	}

	private segmentRows(segments: TrackSegment[]): string[][] {
		const rows: string[][] = [];
		for (let i = 0; i < segments.length; i++) {
			rows.push(
				this.segmentRow(segments[i], this.classifySegment(segments[i].type)),
			);
		}
		if (rows.length === 0) {
			rows.push(["No segments", "", "", "", ""]);
		}
		return rows;
	}

	private segmentRow(segment: TrackSegment, set: SegmentSet): string[] {
		return [
			segment.description,
			String(segment.type),
			String(segment.trackGroup),
			String(segment.length),
			set + " | " + this.formatSegmentFlags(segment),
		];
	}

	private trackGroupRows(descriptor: RideTypeDescriptor): string[][] {
		const rows: string[][] = [];
		this.addGroupRows(
			rows,
			"standard",
			descriptor.standardTrackGroups,
			descriptor.standardTrackSegments,
		);
		this.addGroupRows(
			rows,
			"extra",
			descriptor.extraTrackGroups,
			descriptor.extraTrackSegments,
		);
		if (rows.length === 0) {
			rows.push(["No groups", "", "", "", ""]);
		}
		return rows;
	}

	private addGroupRows(
		rows: string[][],
		label: string,
		groupIds: number[],
		segments: TrackSegment[],
	): void {
		for (let i = 0; i < groupIds.length; i++) {
			const groupId = groupIds[i];
			rows.push([
				label + " group",
				String(groupId),
				String(this.countSegmentsInGroup(segments, groupId)),
				"",
				this.exampleSegmentInGroup(segments, groupId),
			]);
		}
	}

	private pickedPieceRows(): string[][] {
		if (!this.selection) {
			return [["No ride selected", "", "", "", ""]];
		}

		const trackType = this.selection.trackElement.trackType;
		const segment = context.getTrackSegment(trackType);
		if (!segment) {
			return [
				[
					"Picked track type",
					String(trackType),
					"",
					"",
					"No descriptor segment",
				],
			];
		}
		return [this.segmentRow(segment, this.classifySegment(trackType))];
	}

	private classifySegment(type: number): SegmentSet {
		if (!this.selection) {
			return "not listed";
		}
		if (
			this.hasSegmentType(this.selection.descriptor.standardTrackSegments, type)
		) {
			return "standard";
		}
		if (
			this.hasSegmentType(this.selection.descriptor.extraTrackSegments, type)
		) {
			return "extra";
		}
		return "not listed";
	}

	private hasSegmentType(segments: TrackSegment[], type: number): boolean {
		for (let i = 0; i < segments.length; i++) {
			if (segments[i].type === type) {
				return true;
			}
		}
		return false;
	}

	private countSegmentsInGroup(
		segments: TrackSegment[],
		groupId: number,
	): number {
		let count = 0;
		for (let i = 0; i < segments.length; i++) {
			if (segments[i].trackGroup === groupId) {
				count++;
			}
		}
		return count;
	}

	private exampleSegmentInGroup(
		segments: TrackSegment[],
		groupId: number,
	): string {
		for (let i = 0; i < segments.length; i++) {
			if (segments[i].trackGroup === groupId) {
				return segments[i].description;
			}
		}
		return "";
	}

	private formatDescriptorSummary(descriptor: RideTypeDescriptor): string {
		return (
			"Standard: " +
			descriptor.standardTrackSegments.length +
			" | Extra: " +
			descriptor.extraTrackSegments.length +
			" | Groups: " +
			descriptor.standardTrackGroups.length +
			" + " +
			descriptor.extraTrackGroups.length +
			" | " +
			this.formatAggregateFlags(descriptor.standardTrackSegments)
		);
	}

	private formatAggregateFlags(segments: TrackSegment[]): string {
		let chainLift = false;
		let banked = false;
		let inversion = false;
		let underwater = false;
		let aboveGround = false;

		for (let i = 0; i < segments.length; i++) {
			const segment = segments[i];
			chainLift = chainLift || segment.allowsChainLift;
			banked = banked || segment.isBanked;
			inversion = inversion || segment.isInversion || segment.countsAsInversion;
			underwater = underwater || segment.onlyAllowedUnderwater;
			aboveGround = aboveGround || segment.onlyAllowedAboveGround;
		}

		const flags: string[] = [];
		if (chainLift) flags.push("chain lift");
		if (banked) flags.push("banked");
		if (inversion) flags.push("inversions");
		if (underwater) flags.push("underwater");
		if (aboveGround) flags.push("above ground");
		if (flags.length === 0) {
			return "no special flags";
		}
		return flags.join(", ");
	}

	private formatSegmentFlags(segment: TrackSegment): string {
		const flags: string[] = [];
		if (segment.allowsChainLift) flags.push("chain");
		if (segment.isBanked) flags.push("banked");
		if (segment.isInversion || segment.countsAsInversion)
			flags.push("inversion");
		if (segment.isHelix) flags.push("helix");
		if (segment.isSlopedTurn) flags.push("sloped turn");
		if (segment.onlyAllowedUnderwater) flags.push("underwater");
		if (segment.onlyAllowedAboveGround) flags.push("above ground");
		if (flags.length === 0) {
			return "plain";
		}
		return flags.join(", ");
	}

	private formatNullableSegment(segment: TrackSegment | null): string {
		if (!segment) {
			return "None";
		}
		return segment.description + " (#" + segment.type + ")";
	}

	private isDescriptorApiAvailable(): boolean {
		return typeof context.getRideTypeDescriptor === "function";
	}
}
