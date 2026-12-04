/**
 * Site imagery, labelled by kind so a render is NEVER presented as a completed
 * build: "photo" (real photograph), "drawing" (Sean's drawings), "render"
 * (design visualisation). Brief images come from the generated work-images.ts;
 * the June 2026 portfolio renders are declared here with their real sizes.
 */
import { wi, type WorkImage } from "./work-images";

export type { WorkImage } from "./work-images";
export { wi, kindLabel } from "./work-images";

/** Existing /portfolio assets (June 2026) — Sean's renders + the hero pair. */
export const portfolioImages = {
  heroBefore: {
    src: "/portfolio/hero-before.jpg",
    width: 708,
    height: 531,
    kind: "photo",
    alt: "Rear of a Wirral semi-detached home before its redesign",
  },
  heroAfter: {
    src: "/portfolio/hero-after.jpg",
    width: 717,
    height: 537,
    kind: "render",
    alt: "Design visualisation of the same home with a single-storey rear extension",
  },
  gardenRoom: {
    src: "/portfolio/viz-garden-extension.jpg",
    width: 896,
    height: 598,
    kind: "render",
    // The same render as the Neston rear extension (nestonConcept) — an attached
    // gable-ended extension, not a detached garden room (Dec 2026 review).
    alt: "Design visualisation of a brick rear extension with a fully glazed gable end",
  },
  lanternExtension: {
    src: "/portfolio/viz-lantern-extension.jpg",
    width: 1000,
    height: 633,
    kind: "render",
    alt: "Design visualisation of a rear extension with a roof lantern",
  },
  chapelGallery: {
    src: "/portfolio/viz-concept-a.jpg",
    width: 696,
    height: 674,
    kind: "render",
    alt: "Design visualisation of a former chapel converted into an art gallery",
  },
  singleStorey: {
    src: "/portfolio/viz-single-storey.jpg",
    width: 900,
    height: 740,
    kind: "render",
    alt: "Design visualisation of a single-storey brick commercial building with parking",
  },
  pharmacy: {
    src: "/portfolio/viz-concept-b.jpg",
    width: 903,
    height: 626,
    kind: "render",
    alt: "Design visualisation of a pharmacy shopfront and fit-out",
  },
} satisfies Record<string, WorkImage>;

type ServiceMedia = { card?: WorkImage; gallery?: WorkImage[] };

/**
 * Per-service card image + "Examples of this work" gallery (keyed by service
 * slug). Kept here rather than in services.ts so content copy and imagery can be
 * edited independently. Only genuine SC work is used.
 */
export const serviceMedia: Record<string, ServiceMedia> = {
  "house-extensions": {
    // Dec 2026 review (S2): Sean's design visualisation is the tile; extCorner is
    // off the whole site (publish:false). meolsRearConcept is now a 1122px source.
    card: wi("meolsRearConcept"),
    gallery: [
      wi("extRearPebbledash", "Completed single-storey rear extension"),
      wi("extLanternAfter", "Completed extension with roof lantern"),
      wi("extLanternDrawing", "Proposed rear elevation for the same extension"),
      wi("meolsRearConcept", "Design visualisation — rear extension with roof lantern"),
      wi("heroDuring", "Rear extension during the build"),
      wi("vizBifold", "Design visualisation — rear extension with bi-folds"),
    ],
  },
  "loft-conversions": {
    card: wi("loftDormerAfter"),
    gallery: [
      wi("loftDormerAfter", "Completed dormer loft conversion"),
      wi("loftDormerDrawing", "Proposed elevation for a dormer loft conversion"),
      wi("loftTileHung", "Completed tile-hung dormer"),
      wi("loftTimberClad", "Completed timber-clad dormer"),
      wi("loftRear", "Completed rear loft conversion"),
      wi("loftRearDormerDrawing", "Proposed rear dormer with Juliet balconies"),
    ],
  },
  "garage-conversion-drawings-wirral": {
    // Dec 2026 review (S6): the Liscard design visualisation (house number blurred).
    card: wi("liscGarageConcept"),
    gallery: [
      wi("garage1BeforeInterior", "Before — the garage as it was"),
      wi("garage1During", "During — the new room taking shape"),
      wi("garage1AfterInterior", "After — the finished room"),
      wi("garage1After", "After — new window in place of the garage door"),
      wi("garage2After", "Garage conversion with extended porch canopy"),
      wi("garage2Interior", "Converted garage fitted out as a boot room"),
    ],
  },
  "front-porch-extension-design": {
    // Dec 2026 review (S7): Sean's porch images. All three are design
    // visualisations (the third carries an embedded ChatGPT tag), so labelled so.
    card: wi("svcPorchWcViz"),
    gallery: [
      wi("svcPorchWcViz", "Design visualisation — porch extension with a WC"),
      wi("svcPorchWc", "Design visualisation — porch with a downstairs WC"),
      wi("svcPorchOakConcept", "Concept design — oak-framed porch"),
      wi("garage2After", "New porch canopy running across the frontage"),
    ],
  },
  "bespoke-garden-room-design": {
    // Dec 2026 review (S5): new tile + four more design visualisations. The old
    // "brick garden room" image is gone from here: it is the Neston gable-ended
    // REAR EXTENSION render (same picture as nestonConcept), not a garden room.
    card: wi("svcGardenRoomBar"),
    gallery: [
      wi("vizTimberClad", "Design visualisation — timber-clad garden building"),
      wi("svcGardenRoomBrickPool", "Design visualisation — brick garden room by a reflecting pool"),
      wi("svcGardenRoomOakExternal", "Design visualisation — oak-framed garden room, outside"),
      wi("svcGardenRoomOakInterior", "Design visualisation — an oak-framed garden room interior"),
      wi("svcGardenRoomContainer", "Design visualisation — steel-clad garden room with deck"),
    ],
  },
  "planning-drawings-wirral": {
    // Dec 2026 review (S3 + S9): the ground-floor plan is the tile, and the
    // gallery is the West Kirby planning set Sean supplied (street name removed).
    card: wi("houseFloorPlan"),
    gallery: [
      wi("wkGroundPlan", "Ground-floor plan — loft conversion, West Kirby"),
      wi("wkFirstPlan", "First-floor plan"),
      wi("wkFirstPlan3d", "First-floor plan with a 3D cut-away"),
      wi("wkLoftPlanDormers", "Loft and roof plans — two new dormers"),
      wi("wkSideElevations", "Existing and proposed side elevations"),
      wi("wkFrontElevations", "Existing and proposed front elevations"),
      wi("wkRearElevations", "Existing and proposed elevations — second dormer"),
    ],
  },
  "building-regulations-drawings-wirral": {
    // Dec 2026 review (S4): Sean asked for the "Examples of this work" section to
    // come off this page (his screenshot framed the whole section), so no gallery.
    card: wi("houseSectionsAB"),
  },
  "residential-design": {
    // Dec 2026 review (S8): design visualisation of the new house as the tile.
    card: wi("houseRender"),
    gallery: [
      wi("houseSketchViews", "3D line views — new detached house"),
      wi("houseFrontSide", "Front and side elevations"),
      wi("houseRearSide", "Rear and side elevations"),
      wi("houseFloorPlan", "Ground-floor plan"),
      wi("houseRoofPlan", "Roof plan"),
      wi("houseSectionsAB", "Sections"),
    ],
  },
  "change-of-use-applications": {
    card: portfolioImages.chapelGallery,
    gallery: [
      { ...portfolioImages.chapelGallery, caption: "Design visualisation — chapel to art gallery" },
      wi("chapelRender", "Design render of the same conversion"),
    ],
  },
  "measured-building-surveys": {
    card: wi("houseRoofPlan"),
  },
  "concept-design-feasibility": {
    card: wi("houseSketchViews"),
    gallery: [
      wi("houseSketchViews", "Early 3D line views to test the massing"),
      wi("vizFlatRoofLantern", "Design visualisation — flat-roof extension option"),
      wi("vizBifold", "Design visualisation — open-plan rear extension option"),
    ],
  },
};

export function getServiceMedia(slug: string): ServiceMedia {
  return serviceMedia[slug] ?? {};
}
