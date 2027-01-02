export const catalogRoutes = {
  categories: { page: "/categories", resource: "categories", permission: "category", label: "Categories" },
  products: { page: "/products", resource: "products", permission: "product", label: "Products" },
  modifiers: { page: "/add-ons", resource: "modifiers", permission: "modifier", label: "Add-ons" },
  variants: { page: "/sizes-and-options", resource: "variants", permission: "variant", label: "Sizes & Options" },
  stations: { page: "/stations", resource: "stations", permission: "station", label: "Preparation stations" },
} as const;

export const legacyCatalogPageRoutes = [
  { source: "/variants", destination: catalogRoutes.variants.page, permanent: true },
  { source: "/modifiers", destination: catalogRoutes.modifiers.page, permanent: true },
];
