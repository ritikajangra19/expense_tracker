import { Bone, CardSkeleton, PageSkeleton } from "@/components/Skeleton";

export default function DashboardLoading() {
  return (
    <PageSkeleton wide label="dashboard">
      <section className="flex flex-col gap-6 py-4">
        <Bone className="h-11 w-72" />
        <div className="flex flex-col gap-3">
          <Bone className="h-4 w-32" />
          <Bone className="h-[clamp(2.75rem,11vw,6.5rem)] w-3/4 max-w-xl" />
          <Bone className="h-5 w-64" />
        </div>
      </section>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card flex flex-col gap-3">
            <Bone className="h-3 w-20" />
            <Bone className="h-7 w-24" />
          </div>
        ))}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <CardSkeleton lines={5} />
        <CardSkeleton lines={5} />
      </div>
      <CardSkeleton lines={4} />
    </PageSkeleton>
  );
}
