import type { Metadata } from "next";
import TrackForm from "@/components/shop/TrackForm";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackPage() {
  return <TrackForm />;
}
