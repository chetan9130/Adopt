import "@fontsource-variable/nunito-sans";
import "./style.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "AdoptDontShop.com | Find your pet",
  description: "Meet adoptable pets and connect with their caregivers.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
