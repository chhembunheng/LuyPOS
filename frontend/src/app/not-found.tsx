import { StatusScreen } from "@/features/errors/status-screen";

export default function NotFound() {
  return <StatusScreen status={404} />;
}
