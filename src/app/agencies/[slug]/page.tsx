import type { Metadata } from "next";
import { ProfileRoute, profileMetadata } from "@/components/profile-route";

// Rendered on a page's first visit, then cached for a day: prerendering hundreds of pages would load the database at build.
export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return profileMetadata("agencies", (await params).slug);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }): Promise<React.JSX.Element> {
  return ProfileRoute({ kind: "agencies", slug: (await params).slug });
}
