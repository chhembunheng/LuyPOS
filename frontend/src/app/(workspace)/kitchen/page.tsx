import { KitchenDisplay } from "@/features/fulfillment/kitchen-display";
import { preparationData } from "@/features/fulfillment/server";

export default async function KitchenPage() {
  return <KitchenDisplay kind="kitchen" {...await preparationData("kitchen")} />;
}
