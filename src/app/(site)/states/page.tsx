export const revalidate = 86400;

import { ProfileIndex, indexMetadata } from "@/components/profile-route";

export const metadata = indexMetadata("states");

export default function Page(): Promise<React.JSX.Element> {
  return ProfileIndex({ kind: "states" });
}
