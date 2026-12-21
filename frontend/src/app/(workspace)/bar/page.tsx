import { KitchenDisplay } from "@/features/fulfillment/kitchen-display";
import { preparationData } from "@/features/fulfillment/server";

export default async function BarPage() {
  return <KitchenDisplay kind="bar" {...await preparationData("bar")} />;
}
