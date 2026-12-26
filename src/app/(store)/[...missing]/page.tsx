import { notFound } from "next/navigation";

/** Any address that does not exist shows the shop's own "not found" page (with its menu and footer). */
export default function Missing() {
  notFound();
}
