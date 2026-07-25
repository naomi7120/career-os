import type { Metadata } from "next";

import { JobDetails } from "@/components/jobs/JobDetails";

export const metadata: Metadata = {
  title: "岗位详情",
};

type JobDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
};

export default async function JobDetailPage({
  params,
  searchParams,
}: JobDetailPageProps) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);

  return <JobDetails id={id} initialEdit={edit === "1"} />;
}
