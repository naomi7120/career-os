import type { Metadata } from "next";

import { JobsCenter } from "@/components/jobs/JobsCenter";

export const metadata: Metadata = {
  title: "岗位收藏",
};

export default function JobsPage() {
  return <JobsCenter />;
}
