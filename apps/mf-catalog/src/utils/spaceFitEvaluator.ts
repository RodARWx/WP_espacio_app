import type {
  ItemFitEvaluation,
  PropertyCatalogItem,
  RoomDimension,
  SpaceFitItemInput,
  SpaceFitSummary,
} from "../types/catalog";

const TIGHT_MARGIN_METERS = 0.12;

function fitsInRoom(item: SpaceFitItemInput, room: RoomDimension): boolean {
  const fitsOrientationA = item.length <= room.length && item.width <= room.width;
  const fitsOrientationB = item.width <= room.length && item.length <= room.width;
  return (fitsOrientationA || fitsOrientationB) && item.height <= room.height;
}

/**
 * Evaluates whether a list of furniture/equipment items can pass through
 * the property's main access door and fit into at least one room (INV-02).
 */
export function evaluateSpaceFit(
  property: PropertyCatalogItem,
  items: SpaceFitItemInput[]
): SpaceFitSummary {
  const { accessSpecs, rooms } = property;

  const evaluations: ItemFitEvaluation[] = items.map((item) => {
    // An item can be rotated 90 deg on the floor plane when passing through a door
    const passingWidth = Math.min(item.length, item.width);
    const doorClearanceM = Number((accessSpecs.mainDoorWidth - passingWidth).toFixed(2));
    const heightClearanceM = Number((accessSpecs.mainDoorHeight - item.height).toFixed(2));
    const matchingRoom = rooms.find((room) => fitsInRoom(item, room)) ?? null;

    if (doorClearanceM < 0) {
      return {
        item,
        verdict: "ACCESS_BOTTLENECK",
        doorClearanceM,
        heightClearanceM,
        matchedRoom: matchingRoom?.name ?? null,
        reason: `INV-02: Ancho mínimo (${passingWidth.toFixed(2)} m) excede la puerta principal (${accessSpecs.mainDoorWidth.toFixed(2)} m).`,
      };
    }

    if (heightClearanceM < 0) {
      return {
        item,
        verdict: "ACCESS_BOTTLENECK",
        doorClearanceM,
        heightClearanceM,
        matchedRoom: matchingRoom?.name ?? null,
        reason: `INV-02: Altura (${item.height.toFixed(2)} m) excede el dintel de puerta (${accessSpecs.mainDoorHeight.toFixed(2)} m).`,
      };
    }

    if (!matchingRoom) {
      return {
        item,
        verdict: "ACCESS_BOTTLENECK",
        doorClearanceM,
        heightClearanceM,
        matchedRoom: null,
        reason: "Ningún ambiente interno cumple con el largo/ancho/alto requerido.",
      };
    }

    if (doorClearanceM < TIGHT_MARGIN_METERS || heightClearanceM < TIGHT_MARGIN_METERS) {
      return {
        item,
        verdict: "TIGHT_FIT",
        doorClearanceM,
        heightClearanceM,
        matchedRoom: matchingRoom.name,
        reason: `Pasa con holgura justa (${doorClearanceM.toFixed(2)} m lateral) hacia ${matchingRoom.name}.`,
      };
    }

    return {
      item,
      verdict: "FITS",
      doorClearanceM,
      heightClearanceM,
      matchedRoom: matchingRoom.name,
      reason: `Ingreso fluido (+${doorClearanceM.toFixed(2)} m de holgura) en ${matchingRoom.name}.`,
    };
  });

  const minDoorClearanceM =
    evaluations.length > 0
      ? Math.min(...evaluations.map((e) => e.doorClearanceM))
      : accessSpecs.mainDoorWidth;

  let overallVerdict: SpaceFitSummary["overallVerdict"] = "FITS";
  if (evaluations.some((e) => e.verdict === "ACCESS_BOTTLENECK")) {
    overallVerdict = "ACCESS_BOTTLENECK";
  } else if (evaluations.some((e) => e.verdict === "TIGHT_FIT")) {
    overallVerdict = "TIGHT_FIT";
  }

  return {
    overallVerdict,
    minDoorClearanceM: Number(minDoorClearanceM.toFixed(2)),
    evaluations,
  };
}

export function getTotalUsableArea(property: PropertyCatalogItem): number {
  return Number(
    property.rooms.reduce((sum, room) => sum + room.usableArea, 0).toFixed(1)
  );
}

export function getMaxClearHeight(property: PropertyCatalogItem): number {
  return Math.max(...property.rooms.map((room) => room.height));
}
